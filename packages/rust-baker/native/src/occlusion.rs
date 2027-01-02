use crate::vector::Vector;

pub struct Face {
    id: usize,
    a: Vector,
    ab: Vector,
    ac: Vector,
    normal: Vector,
    pub colour: Vector,
    pub filter: Option<Vector>,
}
impl Face {
    pub fn new(
        id: usize,
        a: Vector,
        b: Vector,
        c: Vector,
        colour: Vector,
        filter: Option<Vector>,
    ) -> Self {
        let ab = b - a;
        let ac = c - a;
        Self {
            id,
            a,
            ab,
            ac,
            normal: ab.cross(ac).unit(),
            colour,
            filter,
        }
    }
    fn depth(&self, origin: Vector, ray: Vector) -> Option<f64> {
        let p = ray.cross(self.ac);
        let determinant = self.ab.dot(p);
        if determinant.abs() < 1e-12 {
            return None;
        }
        let t = origin - self.a;
        let u = t.dot(p) / determinant;
        if !(-1e-10..=1. + 1e-10).contains(&u) {
            return None;
        }
        let q = t.cross(self.ab);
        let v = ray.dot(q) / determinant;
        if v < -1e-10 || u + v > 1. + 1e-10 {
            return None;
        }
        let depth = self.ac.dot(q) / determinant;
        (depth > 1e-6).then_some(depth)
    }
}
pub struct Hit<'a> {
    pub face: &'a Face,
    pub normal: Vector,
    pub distance: f64,
}
struct Node {
    low: [f64; 3],
    high: [f64; 3],
    start: usize,
    end: usize,
    next: usize,
    plane: Option<usize>,
}
pub struct Tree {
    nodes: Vec<Node>,
    faces: Vec<Face>,
}
impl Tree {
    pub fn new(mut faces: Vec<Face>) -> Self {
        let mut nodes = Vec::new();
        if !faces.is_empty() {
            build(&mut nodes, &mut faces, 0)
        }
        Self { nodes, faces }
    }
    fn trace(&self, origin: Vector, ray: Vector, mut limit: f64, any: bool) -> Option<Hit<'_>> {
        let inverse = ray.values().map(|v| 1. / v);
        let mut index = 0;
        let mut result = None;
        let mut best = usize::MAX;
        'walk: while index < self.nodes.len() {
            let node = &self.nodes[index];
            if let Some(axis) = node.plane {
                // A whole coplanar leaf can be rejected before testing either triangle.
                let depth = (node.low[axis] - origin.values()[axis]) * inverse[axis];
                if depth < 0. || depth > limit * (1. + 4. * f64::EPSILON) {
                    index = node.next;
                    continue;
                }
            } else {
                let mut near: f64 = 0.;
                let mut far = limit;
                for (axis, reciprocal) in inverse.iter().enumerate() {
                    let point = origin.values()[axis];
                    if ray.values()[axis] == 0. {
                        if point < node.low[axis] || point > node.high[axis] {
                            index = node.next;
                            continue 'walk;
                        }
                        continue;
                    }
                    let a = (node.low[axis] - point) * reciprocal;
                    let b = (node.high[axis] - point) * reciprocal;
                    near = near.max(a.min(b));
                    far = far.min(a.max(b));
                }
                if near > far * (1. + 4. * f64::EPSILON) {
                    index = node.next;
                    continue;
                }
            }
            index += 1;
            for face in &self.faces[node.start..node.end] {
                let Some(distance) = face.depth(origin, ray) else {
                    continue;
                };
                if distance < limit || (distance == limit && best != usize::MAX && face.id < best) {
                    limit = distance;
                    best = face.id;
                    let normal = if face.normal.dot(ray) > 0. {
                        Vector::ZERO - face.normal
                    } else {
                        face.normal
                    };
                    result = Some(Hit {
                        face,
                        normal,
                        distance,
                    });
                    if any {
                        return result;
                    }
                }
            }
        }
        result
    }
}

// Preorder with a skip index keeps each ray's traversal stack empty.
fn build(nodes: &mut Vec<Node>, faces: &mut [Face], start: usize) {
    let mut low = [f64::INFINITY; 3];
    let mut high = [f64::NEG_INFINITY; 3];
    for face in faces.iter() {
        for point in [face.a, face.a + face.ab, face.a + face.ac] {
            for (i, v) in point.values().into_iter().enumerate() {
                low[i] = low[i].min(v);
                high[i] = high[i].max(v)
            }
        }
    }
    // Group small sets of axial panels by plane. Median splits otherwise
    // put opposite walls in overlapping boxes, visiting every leaf.
    if faces.len() > 4 && faces.len() <= 32 {
        for (axis, &minimum) in low.iter().enumerate() {
            let plane = |face: &Face| {
                face.a.values()[axis] == minimum
                    && face.ab.values()[axis] == 0.
                    && face.ac.values()[axis] == 0.
            };
            let count = faces.iter().filter(|face| plane(face)).count();
            if count > 0 && count < faces.len() {
                faces.sort_by_key(|face| !plane(face));
                let (panels, rest) = faces.split_at_mut(count);
                build(nodes, panels, start);
                build(nodes, rest, start + count);
                return;
            }
        }
    }
    let slot = nodes.len();
    nodes.push(Node {
        low,
        high,
        start,
        end: start + faces.len(),
        next: 0,
        plane: (0..3).find(|&axis| low[axis] == high[axis]),
    });
    if faces.len() > 4 {
        nodes[slot].plane = None;
        let axis = (0..3)
            .max_by(|&a, &b| (high[a] - low[a]).total_cmp(&(high[b] - low[b])))
            .unwrap();
        let centre = |face: &Face| (face.a * 3. + face.ab + face.ac).values()[axis];
        faces.sort_by(|a, b| centre(a).total_cmp(&centre(b)).then(a.id.cmp(&b.id)));
        let middle = faces.len() / 2;
        let (left, right) = faces.split_at_mut(middle);
        nodes[slot].end = start;
        build(nodes, left, start);
        build(nodes, right, start + middle);
    }
    nodes[slot].next = nodes.len();
}

pub struct Rays<'a> {
    pub tree: &'a Tree,
    pub count: u64,
}
impl<'a> Rays<'a> {
    pub fn hit(&mut self, origin: Vector, ray: Vector, limit: f64) -> Option<Hit<'a>> {
        self.count += 1;
        self.tree.trace(origin, ray, limit, false)
    }
    pub fn blocked(&mut self, origin: Vector, ray: Vector, limit: f64) -> bool {
        self.count += 1;
        self.tree.trace(origin, ray, limit, true).is_some()
    }
    pub fn transmit(
        &mut self,
        mut origin: Vector,
        ray: Vector,
        mut distance: f64,
        mut colour: Vector,
        glass_only: bool,
    ) -> Option<Vector> {
        let mut crossed = false;
        while let Some(hit) = self.hit(origin, ray, distance) {
            colour = colour * hit.face.filter?;
            crossed = true;
            origin = origin + ray * hit.distance + ray * 1e-5;
            distance -= hit.distance + 1e-5;
        }
        (!glass_only || crossed).then_some(colour)
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn panes_multiply_before_lamp() {
        let pane = |i| {
            Face::new(
                i,
                [0., 0., i as f64].into(),
                [1., 0., i as f64].into(),
                [0., 1., i as f64].into(),
                Vector::ZERO,
                Some([1., 0.5, 0.].into()),
            )
        };
        let tree = Tree::new(vec![pane(1), pane(2), pane(4)]);
        let mut rays = Rays {
            tree: &tree,
            count: 0,
        };
        let ray = [0., 0., 1.].into();
        assert_eq!(
            rays.transmit(Vector::ZERO, ray, 3., [1.; 3].into(), true),
            Some([1., 0.25, 0.].into())
        );
        assert_eq!(
            rays.transmit(Vector::ZERO, ray, 0.5, [1.; 3].into(), true),
            None
        );
    }
}

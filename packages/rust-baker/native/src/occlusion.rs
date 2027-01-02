mod boundary;
mod bvh;
use crate::vector::Vector;
use bvh::{Bounds, Contents, MAX_DEPTH, Node};

type Point = [f32; 3];
fn cross([x, y, z]: Point, [a, b, c]: Point) -> Point {
    [y * c - z * b, z * a - x * c, x * b - y * a]
}
fn dot(a: Point, b: Point) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn narrow(v: Vector) -> Point {
    v.values().map(|value| value as f32)
}

struct Ray {
    origin: Point,
    direction: Point,
    inverse: Point,
}
pub struct Face {
    id: usize,
    a: Point,
    ab: Point,
    ac: Point,
    bounds: Bounds,
    normal: Vector,
    point: Vector,
    edges: [Vector; 2],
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
            a: narrow(a),
            ab: narrow(ab),
            ac: narrow(ac),
            bounds: Bounds::triangle([a, b, c].map(narrow)),
            normal: ab.cross(ac).unit(),
            point: a,
            edges: [ab, ac],
            colour,
            filter,
        }
    }
    // Reproject the selected hit onto its plane before evaluating the next bounce.
    fn distance(&self, origin: Vector, direction: Vector) -> f64 {
        (self.point - origin).dot(self.normal) / direction.dot(self.normal)
    }
    // Shared edges and nearly coincident hits need more than a float's mantissa.
    fn edge_depth(&self, origin: Vector, direction: Vector) -> Option<f32> {
        let [ab, ac] = self.edges;
        let p = direction.cross(ac);
        let det = ab.dot(p);
        if det.abs() < 1e-12 {
            return None;
        }
        let t = origin - self.point;
        let q = t.cross(ab);
        let u = t.dot(p) / det;
        let v = direction.dot(q) / det;
        let d = ac.dot(q) / det;
        (u >= -1e-10 && v >= -1e-10 && u + v <= 1. + 1e-10 && d > 1e-6).then_some(d as f32)
    }
    #[inline(always)]
    fn depth(&self, ray: &Ray, origin: Vector, direction: Vector) -> Option<f32> {
        let p = cross(ray.direction, self.ac);
        let det = dot(self.ab, p);
        if det.abs() < 1e-12 {
            return None;
        }
        let t = [0, 1, 2].map(|i| ray.origin[i] - self.a[i]);
        let inverse = 1. / det;
        let u = dot(t, p) * inverse;
        const EPS: f32 = 16. * f32::EPSILON;
        if !(-EPS..=1. + EPS).contains(&u) {
            return None;
        }
        let q = cross(t, self.ab);
        let v = dot(ray.direction, q) * inverse;
        if v < -EPS || u + v > 1. + EPS {
            return None;
        }
        let depth = dot(self.ac, q) * inverse;
        if u < EPS || v < EPS || u + v > 1. - EPS || depth.abs() < 1e-5 {
            return self.edge_depth(origin, direction);
        }
        (depth > 1e-6).then_some(depth)
    }
}
pub struct Hit<'a> {
    pub face: &'a Face,
    pub normal: Vector,
    pub distance: f64,
}
pub struct Tree {
    boundary: Option<boundary::Boundary>,
    nodes: Vec<Node>,
    faces: Vec<Face>,
}
impl Tree {
    pub fn new(mut faces: Vec<Face>) -> Self {
        let boundary = boundary::Boundary::extract(&mut faces);
        let mut nodes = Vec::new();
        if !faces.is_empty() {
            bvh::build(&mut nodes, &mut faces, 0, 0);
        }
        Self {
            nodes,
            faces,
            boundary,
        }
    }
    fn trace<const ANY_HIT: bool>(
        &self,
        origin: Vector,
        direction: Vector,
        distance: f64,
    ) -> Option<(&Face, f32)> {
        let best = self
            .boundary
            .as_ref()
            .and_then(|shell| shell.intersect(origin, direction, distance));
        if self.nodes.is_empty() || (ANY_HIT && best.is_some()) {
            return best;
        }
        self.interior::<ANY_HIT>(origin, direction, distance, best)
    }
    fn interior<'a, const ANY_HIT: bool>(
        &'a self,
        origin: Vector,
        direction: Vector,
        distance: f64,
        mut best: Option<(&'a Face, f32)>,
    ) -> Option<(&'a Face, f32)> {
        let original = direction;
        let direction = narrow(direction);
        let ray = Ray {
            origin: narrow(origin),
            direction,
            inverse: direction.map(|v| 1. / v),
        };
        let (mut id, mut limit) = best.map_or((usize::MAX, distance as f32), |(face, depth)| {
            (face.id, depth)
        });
        let mut stack = [(0usize, 0f32); MAX_DEPTH + 1];
        let mut count = 1;
        while count > 0 {
            count -= 1;
            let (slot, entry) = stack[count];
            if entry > limit * (1. + 8. * f32::EPSILON) {
                continue;
            }
            match &self.nodes[slot].contents {
                &Contents::Children(left, right) => {
                    let a = self.nodes[left].bounds.entry(&ray, limit);
                    let b = self.nodes[right].bounds.entry(&ray, limit);
                    let (near, far) = if a <= b {
                        ((left, a), (right, b))
                    } else {
                        ((right, b), (left, a))
                    };
                    if far.1.is_finite() {
                        stack[count] = far;
                        count += 1;
                    }
                    if near.1.is_finite() {
                        stack[count] = near;
                        count += 1;
                    }
                }
                Contents::Leaf(range) => {
                    for face in &self.faces[range.clone()] {
                        let Some(depth) = face.depth(&ray, origin, original) else {
                            continue;
                        };
                        if depth < limit || (depth == limit && best.is_some() && face.id < id) {
                            if ANY_HIT {
                                return Some((face, depth));
                            }
                            best = Some((face, depth));
                            limit = depth;
                            id = face.id;
                        }
                    }
                }
            }
        }
        best
    }
    fn any_hit(&self, origin: Vector, ray: Vector, limit: f64) -> bool {
        self.trace::<true>(origin, ray, limit).is_some()
    }
}
pub struct Rays<'a> {
    pub tree: &'a Tree,
    pub count: u64,
}
impl<'a> Rays<'a> {
    pub fn hit(&mut self, origin: Vector, ray: Vector, limit: f64) -> Option<Hit<'a>> {
        self.count += 1;
        let (face, _) = self.tree.trace::<false>(origin, ray, limit)?;
        let normal = if face.normal.dot(ray) > 0. {
            Vector::ZERO - face.normal
        } else {
            face.normal
        };
        let distance = face.distance(origin, ray);
        (distance > 1e-6 && distance < limit).then_some(Hit {
            face,
            normal,
            distance,
        })
    }
    pub fn blocked(&mut self, origin: Vector, ray: Vector, limit: f64) -> bool {
        self.count += 1;
        self.tree.any_hit(origin, ray, limit)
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
    fn closest_and_shadow_agree_from_both_sides_of_a_stack() {
        let mut faces = Vec::new();
        for z in [19., 7., 3., 1., 11., 13., 5., 17.] {
            faces.push(Face::new(
                faces.len(),
                [0., 0., z].into(),
                [2., 0., z].into(),
                [0., 2., z].into(),
                Vector::ZERO,
                None,
            ));
        }
        let tree = Tree::new(faces);
        let mut rays = Rays {
            tree: &tree,
            count: 0,
        };
        for (z, dz) in [(0., 1.), (20., -1.)] {
            let eye = [0., 0.5, z].into();
            let ray = [0., 0., dz].into();
            assert_eq!(rays.hit(eye, ray, 20.).unwrap().distance, 1.);
            assert!(!rays.blocked(eye, ray, 1.));
            assert!(rays.blocked(eye, ray, 1.1));
            assert!(!rays.blocked([1.9, 1.9, z].into(), ray, 20.));
        }
    }
    #[test]
    fn full_panel_does_not_hide_a_closer_triangle_or_close_an_open_side() {
        let face = |id, a: [f64; 3], b: [f64; 3], c: [f64; 3]| {
            Face::new(id, a.into(), b.into(), c.into(), Vector::ZERO, None)
        };
        let tree = Tree::new(vec![
            face(0, [0., 0., 2.], [1., 0., 2.], [1., 1., 2.]),
            face(1, [1., 1., 2.], [0., 1., 2.], [0., 0., 2.]),
            face(2, [0., 0., 1.], [1., 0., 1.], [0., 1., 1.]),
        ]);
        let mut rays = Rays {
            tree: &tree,
            count: 0,
        };
        let ray = [0., 0., 1.].into();
        assert_eq!(
            rays.hit([0.2, 0.2, 0.].into(), ray, 3.).unwrap().distance,
            1.
        );
        let eye = [0.75, 0.75, 1.5].into();
        assert_eq!(rays.hit(eye, ray, 3.).unwrap().distance, 0.5);
        assert!(!rays.blocked(eye, [1., 0., 1.].into(), 3.));
    }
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

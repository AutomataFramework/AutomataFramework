use super::{Face, Vector};

// Full walls, floors and ceilings bound the distance we need to search in the interior BVH.
// Only merge complementary triangles with identical shading and a shared diagonal.
pub(super) struct Boundary {
    limits: [[f64; 3]; 2],
    panels: [[Option<usize>; 3]; 2],
    faces: Vec<Face>,
}

fn diagonal(face: &Face, limits: &[[f64; 3]; 2], axis: usize) -> Option<(usize, u8)> {
    let a = (axis + 1) % 3;
    let b = (axis + 2) % 3;
    let mut mask = 0u8;
    for point in [
        face.point,
        face.point + face.edges[0],
        face.point + face.edges[1],
    ] {
        let p = point.values();
        let end = |i: usize| limits.iter().position(|v| v[i] == p[i]);
        mask |= 1 << (end(a)? + 2 * end(b)?);
    }
    if mask.count_ones() != 3 || face.normal.values()[axis].abs() != 1. {
        return None;
    }
    let side = limits
        .iter()
        .position(|v| v[axis] == face.point.values()[axis])?;
    Some((side, mask))
}
impl Boundary {
    pub fn extract(faces: &mut Vec<Face>) -> Option<Self> {
        let mut limits = [[f64::INFINITY; 3], [f64::NEG_INFINITY; 3]];
        for face in faces.iter() {
            for point in [
                face.point,
                face.point + face.edges[0],
                face.point + face.edges[1],
            ] {
                for (i, v) in point.values().into_iter().enumerate() {
                    limits[0][i] = limits[0][i].min(v);
                    limits[1][i] = limits[1][i].max(v);
                }
            }
        }
        let mut shell = Self {
            limits,
            panels: [[None; 3]; 2],
            faces: Vec::new(),
        };
        let mut rest = Vec::new();
        for face in faces.drain(..) {
            let matched = rest.last().is_some_and(|previous: &Face| {
                if previous.colour != face.colour
                    || previous.filter != face.filter
                    || previous.normal != face.normal
                {
                    return false;
                }
                for axis in 0..3 {
                    if face.edges.iter().any(|edge| edge.values()[axis] != 0.)
                        || previous.edges.iter().any(|edge| edge.values()[axis] != 0.)
                    {
                        continue;
                    }
                    if let Some((side, mask)) = diagonal(&face, &limits, axis)
                        && let Some((other, second)) = diagonal(previous, &limits, axis)
                        && side == other
                        && matches!(mask & second, 6 | 9)
                        && shell.panels[side][axis].is_none()
                    {
                        shell.panels[side][axis] = Some(shell.faces.len());
                        return true;
                    }
                }
                false
            });
            if matched {
                shell.faces.push(rest.pop().unwrap());
                shell.faces.push(face);
            } else {
                rest.push(face)
            }
        }
        *faces = rest;
        (!shell.faces.is_empty()).then_some(shell)
    }
    #[inline]
    pub fn intersect(&self, origin: Vector, direction: Vector, limit: f64) -> Option<(&Face, f32)> {
        let point = origin.values();
        let ray = direction.values();
        let mut best = limit;
        let mut panel = None;
        for i in 0..3 {
            if point[i] <= self.limits[0][i] || point[i] >= self.limits[1][i] {
                return self.external(origin, direction, limit);
            }
            if ray[i] == 0. {
                continue;
            }
            let side = usize::from(ray[i] > 0.);
            let depth = (self.limits[side][i] - point[i]) / ray[i];
            if depth <= 1e-6 {
                return self.external(origin, direction, limit);
            }
            if depth < best {
                best = depth;
                panel = self.panels[side][i];
            } else if depth == best && best < limit {
                return self.external(origin, direction, limit);
            }
        }
        panel.map(|slot| (&self.faces[slot], best as f32))
    }
    fn external(&self, origin: Vector, direction: Vector, limit: f64) -> Option<(&Face, f32)> {
        self.faces
            .iter()
            .filter_map(|face| {
                let depth = face.edge_depth(origin, direction)?;
                (depth < limit as f32).then_some((face, depth))
            })
            .min_by(|(a, x), (b, y)| x.total_cmp(y).then(a.id.cmp(&b.id)))
    }
}

use super::{Face, Ray};

const BINS: usize = 12;
pub(super) const MAX_DEPTH: usize = 48;

#[derive(Clone, Copy)]
pub(super) struct Bounds {
    low: [f32; 3],
    high: [f32; 3],
}
impl Bounds {
    const EMPTY: Self = Self {
        low: [f32::INFINITY; 3],
        high: [f32::NEG_INFINITY; 3],
    };
    pub(super) fn triangle(points: [[f32; 3]; 3]) -> Self {
        let mut bounds = Self::EMPTY;
        for point in points {
            bounds.include(Self {
                low: point,
                high: point,
            });
        }
        bounds
    }
    fn include(&mut self, other: Self) {
        for i in 0..3 {
            self.low[i] = self.low[i].min(other.low[i]);
            self.high[i] = self.high[i].max(other.high[i]);
        }
    }
    fn centre(self, axis: usize) -> f32 {
        self.low[axis] * 0.5 + self.high[axis] * 0.5
    }
    fn area(self) -> f32 {
        let [x, y, z] = [0, 1, 2].map(|i| self.high[i] - self.low[i]);
        x * y + y * z + z * x
    }
    #[inline(always)]
    pub(super) fn entry(&self, ray: &Ray, limit: f32) -> f32 {
        let mut near = 0f32;
        let mut far = limit;
        for i in 0..3 {
            let origin = ray.origin[i];
            if ray.direction[i] == 0. {
                if origin < self.low[i] || origin > self.high[i] {
                    return f32::INFINITY;
                }
                continue;
            }
            let a = (self.low[i] - origin) * ray.inverse[i];
            let b = (self.high[i] - origin) * ray.inverse[i];
            near = near.max(a.min(b));
            far = far.min(a.max(b));
        }
        if near <= far * (1. + 8. * f32::EPSILON) {
            near
        } else {
            f32::INFINITY
        }
    }
}

#[derive(Clone, Copy)]
struct Bin {
    bounds: Bounds,
    count: usize,
}
impl Bin {
    const EMPTY: Self = Self {
        bounds: Bounds::EMPTY,
        count: 0,
    };
    fn add(&mut self, other: Self) {
        self.bounds.include(other.bounds);
        self.count += other.count;
    }
    fn cost(self) -> f32 {
        self.bounds.area() * self.count as f32
    }
}

#[derive(Clone, Copy)]
struct Axis {
    index: usize,
    low: f32,
    scale: f32,
}
impl Axis {
    fn bin(self, face: &Face) -> usize {
        (((face.bounds.centre(self.index) - self.low) * self.scale) as usize).min(BINS - 1)
    }
}
fn partition(faces: &mut [Face], bounds: Bounds) -> Option<usize> {
    let mut cost = bounds.area() * faces.len() as f32;
    let mut split = None;
    for index in 0..3 {
        let mut low = f32::INFINITY;
        let mut high = f32::NEG_INFINITY;
        for face in faces.iter() {
            let centre = face.bounds.centre(index);
            low = low.min(centre);
            high = high.max(centre);
        }
        if low == high {
            continue;
        }
        let axis = Axis {
            index,
            low,
            scale: BINS as f32 / (high - low),
        };
        let mut bins = [Bin::EMPTY; BINS];
        for face in faces.iter() {
            bins[axis.bin(face)].add(Bin {
                bounds: face.bounds,
                count: 1,
            });
        }
        let mut suffix = [Bin::EMPTY; BINS];
        suffix[BINS - 1] = bins[BINS - 1];
        for i in (1..BINS - 1).rev() {
            suffix[i] = suffix[i + 1];
            suffix[i].add(bins[i]);
        }
        let mut left = Bin::EMPTY;
        for i in 1..BINS {
            left.add(bins[i - 1]);
            let right = suffix[i];
            if left.count == 0 || right.count == 0 {
                continue;
            }
            let candidate = left.cost() + right.cost() + bounds.area() * 0.5;
            if candidate < cost {
                cost = candidate;
                split = Some((axis, i, left.count));
            }
        }
    }
    let (axis, cut, middle) = split?;
    faces.sort_by_key(|face| axis.bin(face) >= cut);
    Some(middle)
}

pub(super) enum Contents {
    Children(usize, usize),
    Leaf(std::ops::Range<usize>),
}
pub(super) struct Node {
    pub bounds: Bounds,
    pub contents: Contents,
}

pub(super) fn build(
    nodes: &mut Vec<Node>,
    faces: &mut [Face],
    start: usize,
    depth: usize,
) -> usize {
    let mut bounds = Bounds::EMPTY;
    for face in faces.iter() {
        bounds.include(face.bounds)
    }
    let slot = nodes.len();
    nodes.push(Node {
        bounds,
        contents: Contents::Leaf(start..start + faces.len()),
    });
    if faces.len() > 2
        && depth < MAX_DEPTH
        && let Some(mid) = partition(faces, bounds)
    {
        let (left, right) = faces.split_at_mut(mid);
        nodes[slot].contents = Contents::Children(
            build(nodes, left, start, depth + 1),
            build(nodes, right, start + mid, depth + 1),
        );
    }
    slot
}

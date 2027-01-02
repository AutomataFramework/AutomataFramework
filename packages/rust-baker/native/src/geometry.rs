use crate::{occlusion::Face, scene::Scene, vector::Vector};

#[derive(Clone, Copy)]
pub struct Vertex {
    pub point: Vector,
    pub normal: Vector,
    pub uv: [f64; 2],
}

pub struct Geometry {
    pub vertices: Vec<Vertex>,
    pub faces: Vec<Face>,
}

pub fn read(scene: &Scene, bytes: &[u8], albedo: bool) -> Result<Geometry, &'static str> {
    let error = "Mismatched bake files";
    if bytes.len() < 24 || &bytes[..4] != b"AFLB" {
        return Err(error);
    }
    let word = |i: usize| u32::from_le_bytes(bytes[i..i + 4].try_into().unwrap()) as usize;
    let count = word(8);
    if word(4) != 1
        || word(12) != count
        || count % 3 != 0
        || word(16) != count / 3
        || word(20) != scene.ranges.len()
        || bytes.len() != 24 + 36 * count + 2 * (count / 3)
    {
        return Err(error);
    }
    let value = |i: usize| f64::from(f32::from_bits(word(24 + 4 * i) as u32));
    let vector = |i| Vector::from([value(i), value(i + 1), value(i + 2)]);
    let mut vertices = Vec::with_capacity(count);
    let mut faces = Vec::new();
    let meshes = scene
        .ranges
        .len()
        .checked_sub(scene.sources.assets)
        .ok_or(error)?;
    let mut shaded = 0;
    for (index, range) in scene.ranges.iter().enumerate() {
        let first = vertices.len();
        if first != range.first || range.length > count - first || range.length % 3 != 0 {
            return Err(error);
        }
        let name = scene
            .names
            .get(range.material)
            .ok_or(error)?
            .as_deref()
            .unwrap_or("");
        let (colour, filter) = scene.sources.colours(name, albedo);
        let end = first + range.length;
        if index < meshes {
            shaded = end
        }
        for slot in first..end {
            let uv = [
                value(6 * count + 2 * slot) * 2048.,
                value(6 * count + 2 * slot + 1) * 2048.,
            ];
            let point = vector(3 * slot);
            let normal = vector(3 * (count + slot));
            if word(24 + 32 * count + 4 * slot) != slot
                || !point
                    .values()
                    .into_iter()
                    .chain(normal.values())
                    .chain(uv)
                    .all(f64::is_finite)
            {
                return Err(error);
            }
            vertices.push(Vertex { point, normal, uv });
        }
        // AFLB gives fixed floors, ceilings and walls owner IDs too.
        let moving = range.owner.is_some()
            && scene.sources.world.sector(range.owner).is_none()
            && range.region.is_none();
        for start in (first..end).step_by(3) {
            let offset = 24 + 36 * count + 2 * (start / 3);
            if u16::from_le_bytes(bytes[offset..offset + 2].try_into().unwrap()) as usize
                != range.material
            {
                return Err(error);
            }
            if moving || name.starts_with("decal-") {
                continue;
            }
            let [a, b, c] = [start, start + 1, start + 2].map(|i| vertices[i].point);
            faces.push(Face::new(start, a, b, c, colour, filter));
        }
    }
    if vertices.len() != count {
        return Err(error);
    }
    vertices.truncate(shaded);
    Ok(Geometry { vertices, faces })
}

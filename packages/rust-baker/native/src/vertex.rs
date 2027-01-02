use crate::{
    geometry::Vertex,
    occlusion::Rays,
    scene::{Scene, Stroke},
    trace::Bake,
    vector::Vector,
};
use std::f64::consts::FRAC_1_SQRT_2;

fn sky(rays: &mut Rays, point: Vector, normal: Vector) -> [u8; 3] {
    let mut sum = Vector::ZERO;
    let mut count = 0;
    let wall = normal.y.abs() < 0.1;
    let mut gap = 0.18;
    let mut check = |ray: Vector, rays: &mut Rays| {
        if let Some(hit) = rays.hit(point, ray, gap)
            && (hit.normal.y - normal.y).abs() > 0.8
        {
            gap = hit.distance
        }
    };
    if wall {
        for y in [1., -1.] {
            check([0., y, 0.].into(), rays)
        }
    }
    for y in [0.25, 0.75] {
        let mut x = f64::sqrt(1. - y * y);
        let mut z = 0.;
        for _ in 0..8 {
            let ray = Vector::from([x, y, z]);
            if !rays.blocked(point, ray, f64::INFINITY) {
                sum = sum + ray;
                count += 1
            }
            if !wall && y == 0.25 {
                check(Vector::from([x, 0., z]).unit(), rays)
            }
            (x, z) = ((x - z) * FRAC_1_SQRT_2, (z + x) * FRAC_1_SQRT_2);
        }
    }
    let Vector { x, y, z } = if count > 0 {
        sum.unit()
    } else {
        [0., 1., 0.].into()
    };
    let scale = 127. / (x.abs() + y + z.abs());
    let bent = if z >= 0. {
        [x * scale, y * scale]
    } else {
        [
            if x < 0. { -1. } else { 1. } * (127. - y * scale),
            127. - x.abs() * scale,
        ]
    };
    let falloff = 1. - gap / 0.18;
    let visible = (f64::from(count) * 255. / 16. + 0.5) as u8;
    let light = (f64::from(visible) * (1. - 0.03 * falloff * falloff) + 0.5) as u8;
    let [a, b] = bent.map(|v| {
        let rounded = v + 0.5;
        let whole = rounded as i16;
        (whole - i16::from(rounded < f64::from(whole))) as u8
    });
    [light, a, b]
}
fn corner(rays: &mut Rays, point: Vector, normal: Vector) -> u8 {
    let up = if normal.y.abs() < 0.9 {
        [0., 1., 0.]
    } else {
        [1., 0., 0.]
    };
    let tangent = normal.cross(up.into()).unit();
    let bitangent = normal.cross(tangent);
    let mut blocked = 0.;
    for x in [-1., 0., 1.] {
        for y in [-1., 0., 1.] {
            if x == 0. && y == 0. {
                continue;
            }
            let ray = (normal + (tangent * x + bitangent * y).unit()).unit();
            if let Some(hit) = rays.hit(point, ray, 0.5) {
                let weight = 1. - hit.distance / 0.5;
                blocked += weight * weight
            }
        }
    }
    (255. * (1. - blocked / 8.) + 0.5) as u8
}
fn paint(point: Vector, sector: Option<&str>, strokes: &[Stroke]) -> [u8; 3] {
    let mut light = Vector::from([0.25; 3]);
    for stroke in strokes {
        if stroke.sector.is_some() && stroke.sector.as_deref() != sector {
            continue;
        }
        let weight =
            stroke.strength * (1. - (point - stroke.position).length() / stroke.radius).max(0.);
        let delta = match stroke.mode.as_str() {
            "add" => stroke.colour,
            "multiply" => light * stroke.colour - light,
            _ => stroke.colour - light,
        };
        light = light + delta * weight
    }
    light.values().map(|value| (value * 128. + 0.5) as u8)
}
pub fn write(bytes: &mut Vec<u8>, scene: &Scene, bake: &Bake, vertices: &[Vertex]) -> u64 {
    let mut rays = Rays {
        tree: bake.tree,
        count: 0,
    };
    let mut bent = Vec::new();
    let mut painted = Vec::new();
    let mut corners = Vec::new();
    for range in scene
        .ranges
        .iter()
        .take(scene.ranges.len() - scene.sources.assets)
    {
        let sector = scene.sources.world.sector(range.owner);
        for triangle in vertices[range.first..range.first + range.length].chunks_exact(3) {
            for vertex in triangle {
                let mut point = vertex.point;
                let mut origin = point + vertex.normal * 0.0001;
                for target in triangle {
                    point = point + (target.point - point) * 1e-5;
                    origin = origin + (target.point - vertex.point) * 0.0001;
                }
                let [light, x, y] = sky(&mut rays, point + vertex.normal * 1e-5, vertex.normal);
                bytes.push(light);
                bent.extend([x, y]);
                if !scene.sources.paint.is_empty() {
                    painted.extend(paint(vertex.point, sector, &scene.sources.paint))
                }
                if scene.sources.world.bake.corner_occlusion {
                    corners.push(corner(&mut rays, origin, vertex.normal))
                }
            }
        }
    }
    bytes.extend(bent);
    bytes.extend(painted);
    bytes.extend(corners);
    rays.count
}

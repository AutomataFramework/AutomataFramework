use crate::{
    occlusion::{Rays, Tree},
    scene::{Settings, Sun},
    vector::Vector,
};
use std::f64::consts::PI;

pub struct Bake<'a> {
    pub tree: &'a Tree,
    pub settings: &'a Settings,
    pub seed: u32,
    pub bounces: u32,
    pub tinted: bool,
    pub material: bool,
}
struct Random(u32);
impl Random {
    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_mul(1664525).wrapping_add(1013904223);
        f64::from(self.0 as i32) / 2147483648.
    }
    fn sun(&mut self, axis: Vector, (u, v): (Vector, Vector)) -> Vector {
        loop {
            let x = self.next();
            let y = self.next();
            if x * x + y * y <= 1. {
                return (axis + (u * x + v * y) * 0.035).unit();
            }
        }
    }
    // Adding a unit normal to a uniform sphere direction and normalizing
    // gives the cosine-weighted hemisphere, so diffuse throughput is albedo.
    fn direction(&mut self, normal: Option<Vector>) -> Vector {
        loop {
            let v = Vector::from([self.next(), self.next(), self.next()]);
            let square = v.dot(v);
            if square > 1. || square == 0. {
                continue;
            }
            let ray = v / square.sqrt();
            return match normal {
                Some(n) => (ray + n).unit(),
                None => ray,
            };
        }
    }
}
pub type Bands = [Vector; 9];
pub struct Sample {
    pub bands: Bands,
    pub sun: Bands,
    pub count: u64,
}

struct Path<'a> {
    rays: Rays<'a>,
    random: Random,
    key: &'a Sun,
    sun_ray: Vector,
    disc: Option<(Vector, Vector)>,
    settings: &'a Settings,
    tinted: bool,
    samples: u32,
    surface: Option<Vector>,
    bands: Bands,
    sun: Bands,
}
impl Path<'_> {
    fn project(&mut self, ray: Vector, colour: Vector, weight: f64) {
        if let Some(normal) = self.surface {
            self.bands[0] = self.bands[0] + colour * weight * normal.dot(ray).max(0.) / PI;
            return;
        }
        let Vector { x, y, z } = ray;
        let basis = [
            0.2820947918,
            0.4886025119 * y,
            0.4886025119 * z,
            0.4886025119 * x,
            1.0925484306 * x * y,
            1.0925484306 * y * z,
            0.3153915653 * (3. * z * z - 1.),
            1.0925484306 * x * z,
            0.5462742153 * (x * x - y * y),
        ];
        for (index, value) in basis.into_iter().enumerate() {
            let scale = match index {
                0 => 1.,
                1..=3 => 2. / 3.,
                _ => 0.25,
            };
            self.bands[index] = self.bands[index] + colour * (value * weight * PI * scale);
        }
    }
    fn source(
        &mut self,
        origin: Vector,
        normal: Option<Vector>,
        ray: Vector,
        colour: Vector,
        distance: f64,
        weight: f64,
    ) -> Vector {
        let cosine = normal.map_or(1., |n| n.dot(ray));
        if cosine <= 0. {
            return Vector::ZERO;
        }
        let colour = if self.tinted {
            let glass = self.surface.is_some() && normal.is_none() && distance.is_infinite();
            let Some(filtered) = self.rays.transmit(origin, ray, distance, colour, glass) else {
                return Vector::ZERO;
            };
            filtered
        } else if self.rays.blocked(origin, ray, distance) {
            return Vector::ZERO;
        } else {
            colour
        };
        if normal.is_some() {
            return colour * cosine * weight / PI;
        }
        self.project(ray, colour.radiance(), weight);
        Vector::ZERO
    }
    fn direct(&mut self, origin: Vector, normal: Option<Vector>) -> Vector {
        let mut sum = Vector::ZERO;
        if normal.is_some() || self.surface.is_none() || self.tinted {
            let count = if self.disc.is_some() && normal.is_none() {
                self.samples
            } else {
                1
            };
            for _ in 0..count {
                let ray = self
                    .disc
                    .map_or(self.sun_ray, |disc| self.random.sun(self.sun_ray, disc));
                sum = sum
                    + self.source(
                        origin,
                        normal,
                        ray,
                        self.key.colour,
                        f64::INFINITY,
                        1. / f64::from(count),
                    );
            }
        }
        if normal.is_none() {
            self.sun = self.bands
        }
        for lamp in &self.settings.lamps {
            if lamp.surface_only && (normal.is_some() || self.surface.is_none()) {
                continue;
            }
            let count = if lamp.radius > 0. && normal.is_none() {
                self.samples
            } else {
                1
            };
            for _ in 0..count {
                let mut position = lamp.position;
                if lamp.radius > 0. {
                    position = position + self.random.direction(None) * lamp.radius
                }
                let delta = position - origin;
                let distance = delta.length();
                let weight = 1. / (f64::from(count) * (distance * distance).max(0.01));
                sum =
                    sum + self.source(origin, normal, delta.unit(), lamp.colour, distance, weight);
            }
        }
        sum
    }
    fn gather(&mut self, origin: Vector, ray: Vector, remaining: u32) -> Vector {
        if remaining == 0 {
            return if ray.y > 0. && !self.rays.blocked(origin, ray, f64::INFINITY) {
                self.key.sky
            } else {
                Vector::ZERO
            };
        }
        let Some(hit) = self.rays.hit(origin, ray, f64::INFINITY) else {
            return if ray.y > 0. {
                self.key.sky
            } else {
                Vector::ZERO
            };
        };
        let point = origin + ray * hit.distance + hit.normal * 1e-5;
        let direct = self.direct(point, Some(hit.normal));
        let next = self.random.direction(Some(hit.normal));
        hit.face.colour * (direct + self.gather(point, next, remaining - 1))
    }
}
impl Bake<'_> {
    pub fn sample(
        &self,
        point: Vector,
        index: usize,
        key: &Sun,
        surface: Option<Vector>,
        samples: u32,
    ) -> Sample {
        let seed = self
            .seed
            .wrapping_add((index as u32).wrapping_mul(2654435761))
            ^ 0x80000000;
        let sun_ray = key.direction.unit();
        let disc = self.material.then(|| {
            let up = if sun_ray.y.abs() < 0.9 {
                [0., 1., 0.]
            } else {
                [1., 0., 0.]
            };
            let tangent = sun_ray.cross(up.into()).unit();
            (tangent, sun_ray.cross(tangent))
        });
        let mut path = Path {
            rays: Rays {
                tree: self.tree,
                count: 0,
            },
            random: Random(seed),
            key,
            sun_ray,
            disc,
            settings: self.settings,
            tinted: self.tinted,
            surface,
            samples,
            bands: [Vector::ZERO; 9],
            sun: [Vector::ZERO; 9],
        };
        path.direct(point, None);
        for _ in 0..samples {
            let ray = path.random.direction(surface);
            let colour = path.gather(point, ray, self.bounces).radiance();
            if surface.is_some() {
                path.bands[0] = path.bands[0] + colour / f64::from(samples)
            } else {
                path.project(ray, colour, 4. * PI / f64::from(samples))
            }
        }
        if surface.is_some() {
            path.bands[0] = path.bands[0].radiance()
        }
        Sample {
            bands: path.bands,
            sun: path.sun,
            count: path.rays.count,
        }
    }
}

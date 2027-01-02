mod wavelet;
use crate::{
    geometry::Vertex,
    scene::{Layout, Scene},
    trace::Bake,
    vector::Vector,
};
use rayon::prelude::*;
use wavelet::Texel;

type Pixel = [u8; 4];
fn upper_bound(value: f64) -> usize {
    let whole = value as usize;
    whole + usize::from(value > whole as f64)
}
fn rgbm(colour: Vector) -> Pixel {
    let maximum = colour.x.max(colour.y).max(colour.z);
    let multiplier = upper_bound((maximum * 255. / 8.).clamp(1., 255.)) as f64;
    let [r, g, b] = colour
        .values()
        .map(|v| (v * 255. * 255. / (8. * multiplier) + 0.5) as u8);
    [r, g, b, multiplier as u8]
}
pub(crate) struct Chart {
    left: usize,
    top: usize,
    right: usize,
    bottom: usize,
}
impl Chart {
    pub(crate) fn bounds(vertices: &[Vertex], layout: &Layout) -> Result<Self, &'static str> {
        let mut low = [2048.; 2];
        let mut high = [0.; 2];
        for vertex in vertices {
            for (axis, &value) in vertex.uv.iter().enumerate() {
                let size = [layout.width, layout.height][axis];
                if value < 2. || value + 2. > size as f64 {
                    return Err("Invalid lightmap coordinates");
                }
                low[axis] = f64::min(low[axis], value);
                high[axis] = f64::max(high[axis], value);
            }
        }
        let [left, top] = low.map(|value| (value + 0.5) as usize);
        let [right, bottom] = high.map(upper_bound);
        if left >= right || top >= bottom {
            return Err("Invalid lightmap coordinates");
        }
        Ok(Self {
            left,
            top,
            right,
            bottom,
        })
    }
    fn extend(&self, pixels: &mut [Pixel], width: usize) {
        for ring in 1..=2 {
            let mut fill = Vec::new();
            let left = self.left - ring;
            let right = self.right + ring - 1;
            let top = self.top - ring;
            let bottom = self.bottom + ring - 1;
            for y in top..=bottom {
                for x in left..=right {
                    let index = y * width + x;
                    if pixels[index][3] != 0 {
                        continue;
                    }
                    let nearest =
                        pixels[y.clamp(top + 1, bottom - 1) * width + x.clamp(left + 1, right - 1)];
                    if nearest[3] != 0 {
                        fill.push((index, nearest));
                        continue;
                    }
                    'search: for row in y.saturating_sub(1).max(top + 1)..=(y + 1).min(bottom - 1) {
                        for column in x.saturating_sub(1).max(left + 1)..=(x + 1).min(right - 1) {
                            let pixel = pixels[row * width + column];
                            if pixel[3] != 0 {
                                fill.push((index, pixel));
                                break 'search;
                            }
                        }
                    }
                }
            }
            for (index, pixel) in fill {
                pixels[index] = pixel
            }
        }
    }
}
fn rasterize(triangle: &[Vertex], width: usize, points: &mut Vec<(usize, Vector, Vector)>) {
    let [u, v] = triangle[0].uv;
    let [ax, ay] = [triangle[1].uv[0] - u, triangle[1].uv[1] - v];
    let [bx, by] = [triangle[2].uv[0] - u, triangle[2].uv[1] - v];
    let determinant = ax * by - ay * bx;
    if determinant == 0. {
        return;
    }
    let start = points.len();
    let mut insert = |slot, a: f64, b: f64| {
        let point =
            triangle[0].point * (1. - a - b) + triangle[1].point * a + triangle[2].point * b;
        let normal =
            (triangle[0].normal * (1. - a - b) + triangle[1].normal * a + triangle[2].normal * b)
                .unit();
        points.push((slot, point, normal))
    };
    for y in (v + ay.min(by).min(0.)) as usize..upper_bound(v + ay.max(by).max(0.)) {
        for x in (u + ax.min(bx).min(0.)) as usize..upper_bound(u + ax.max(bx).max(0.)) {
            let dx = x as f64 + 0.5 - u;
            let dy = y as f64 + 0.5 - v;
            let a = (dx * by - dy * bx) / determinant;
            let b = (dy * ax - dx * ay) / determinant;
            if a >= 0. && b >= 0. && a + b <= 1. {
                insert(y * width + x, a, b)
            }
        }
    }
    if points.len() == start {
        let slot = (v + (ay + by) / 3.) as usize * width + (u + (ax + bx) / 3.) as usize;
        points.push((
            slot,
            triangle[0].point * (1. - 1. / 3. - 1. / 3.)
                + triangle[1].point * (1. / 3.)
                + triangle[2].point * (1. / 3.),
            triangle[0].normal,
        ));
    }
}
pub fn write(
    bytes: &mut Vec<u8>,
    scene: &Scene,
    bake: &Bake,
    vertices: &[Vertex],
) -> Result<u64, &'static str> {
    let keys = &scene.settings.sun_keys;
    let key = keys
        .iter()
        .find(|item| item.name == "day")
        .unwrap_or(&keys[0]);
    let mut rays = 0;
    for layout in &scene.layout {
        let width = layout.width;
        if !(1..=2048).contains(&width) || !(1..=2048).contains(&layout.height) {
            return Err("Invalid atlas size");
        }
        let mut pixels = vec![[0; 4]; width * layout.height];
        for range in scene
            .ranges
            .iter()
            .filter(|range| range.region.as_ref() == Some(&layout.region))
        {
            let chart = vertices
                .get(range.first..range.first + range.length)
                .filter(|v| !v.is_empty())
                .ok_or("Invalid chart")?;
            let bounds = Chart::bounds(chart, layout)?;

            let mut points = Vec::new();
            for triangle in chart.chunks_exact(3) {
                rasterize(triangle, width, &mut points)
            }
            // Preserve triangle order for coincident coverage at shared edges.
            let (mut texels, counts): (Vec<_>, Vec<_>) = points
                .par_iter()
                .map(|&(slot, point, normal)| {
                    let sample = bake.sample(
                        point + normal * 1e-5,
                        slot,
                        key,
                        Some(normal),
                        scene.settings.samples,
                    );
                    (
                        Texel {
                            slot,
                            normal,
                            colour: sample.bands[0],
                        },
                        sample.count,
                    )
                })
                .unzip();
            rays += counts.into_iter().sum::<u64>();
            for texel in &texels {
                let x = texel.slot % width;
                let y = texel.slot / width;
                if !(bounds.left..bounds.right).contains(&x)
                    || !(bounds.top..bounds.bottom).contains(&y)
                {
                    return Err("Invalid lightmap coordinates");
                }
            }
            if bake.material {
                wavelet::filter(&bounds, width, &mut texels)
            }
            for texel in texels {
                pixels[texel.slot] = rgbm(texel.colour)
            }
            bounds.extend(&mut pixels, width);
        }
        for channel in pixels.into_iter().flatten() {
            bytes.extend(((f64::from(channel) / 255.) as f32).to_le_bytes())
        }
    }
    Ok(rays)
}

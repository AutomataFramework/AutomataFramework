use super::{Chart, Vector};

#[derive(Clone, Copy)]
pub(super) struct Texel {
    pub slot: usize,
    pub normal: Vector,
    pub colour: Vector,
}

// The index contains only this chart's covered texels. The à trous taps spread
// out each pass, but must never jump a gap or a crease in the surface.
pub(super) fn filter(chart: &Chart, stride: usize, texels: &mut [Texel]) {
    let width = chart.right - chart.left;
    let height = chart.bottom - chart.top;
    let mut indices = vec![usize::MAX; width * height];
    let local = |slot: usize| (slot % stride - chart.left, slot / stride - chart.top);
    for (index, texel) in texels.iter().enumerate() {
        let (x, y) = local(texel.slot);
        indices[y * width + x] = index;
    }
    let mut output = vec![Vector::ZERO; texels.len()];
    for step in [1, 2, 4] {
        for (index, texel) in texels.iter().enumerate() {
            let (x, y) = local(texel.slot);
            let mut total = 4.;
            let mut sum = texel.colour * total;
            for dy in -1isize..=1 {
                'tap: for dx in -1isize..=1 {
                    if dx == 0 && dy == 0 {
                        continue;
                    }
                    let mut next = texel;
                    for offset in 1..=step {
                        let u = x.wrapping_add_signed(dx * offset);
                        let v = y.wrapping_add_signed(dy * offset);
                        if u >= width || v >= height {
                            continue 'tap;
                        }
                        let Some(neighbour) = texels.get(indices[v * width + u]) else {
                            continue 'tap;
                        };
                        if texel.normal.dot(neighbour.normal) < 0.9 {
                            continue 'tap;
                        }
                        next = neighbour;
                    }
                    let delta = next.colour - texel.colour;
                    let scale = 0.018 + 0.1 * texel.colour.dot(texel.colour);
                    let range = scale / (scale + delta.dot(delta));
                    let spatial = if dx == 0 || dy == 0 { 2. } else { 1. };
                    let weight = spatial * range * range * texel.normal.dot(next.normal);
                    sum = sum + next.colour * weight;
                    total += weight;
                }
            }
            output[index] = sum / total;
        }
        for (texel, &colour) in texels.iter_mut().zip(&output) {
            texel.colour = colour
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn smooths_noise_without_crossing_a_corner_hole_or_adjacent_chart() {
        let up = Vector::from([0., 1., 0.]);
        let wall = Vector::from([1., 0., 0.]);
        let texel = |x: usize, normal, c| Texel {
            slot: 20usize + x,
            normal,
            colour: Vector::from([c; 3]),
        };
        let mut first = [
            texel(2, up, 0.2),
            texel(3, up, 0.3),
            texel(4, wall, 0.5),
            texel(6, wall, 0.7),
        ];
        let mut second = [texel(7, wall, 0.9)];
        filter(
            &Chart {
                left: 2,
                right: 7,
                top: 2,
                bottom: 3,
            },
            10,
            &mut first,
        );
        filter(
            &Chart {
                left: 7,
                right: 8,
                top: 2,
                bottom: 3,
            },
            10,
            &mut second,
        );
        assert!(first[0].colour.x > 0.2 && first[1].colour.x < 0.3);
        assert_eq!(first[2].colour.x, 0.5);
        assert_eq!(first[3].colour.x, 0.7);
        assert_eq!(second[0].colour.x, 0.9);
    }
}

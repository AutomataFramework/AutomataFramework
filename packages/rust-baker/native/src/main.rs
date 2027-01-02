#![forbid(unsafe_code)]
mod anatomy;
mod atlas;
mod geometry;
mod occlusion;
mod scene;
#[cfg(test)]
mod tests;
mod trace;
mod vector;
mod vertex;
use rayon::prelude::*;
use scene::Scene;
use sha2::{Digest, Sha256};
use std::{env, fs, path::PathBuf, time::Instant};
use trace::Bake;
use vector::Vector;

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
struct Options {
    scene: PathBuf,
    geometry: PathBuf,
    out: PathBuf,
    threads: usize,
    seed: i64,
    bounces: u32,
    albedo: bool,
    hash: Option<String>,
}
impl Options {
    fn read() -> Result<Self> {
        let mut args = env::args().skip(1);
        let mut flags = std::collections::BTreeMap::new();
        let mut albedo = false;
        while let Some(name) = args.next() {
            if name == "--albedo-bounce" {
                albedo = true;
                continue;
            }
            if ![
                "--scene",
                "--geometry",
                "--out",
                "--threads",
                "--seed",
                "--bounces",
                "--hash",
            ]
            .contains(&name.as_str())
                || flags
                    .insert(name, args.next().ok_or("Missing flag value")?)
                    .is_some()
            {
                return Err("Invalid flag".into());
            }
        }
        let get = |key: &str| flags.get(key).ok_or_else(|| format!("Missing {key}"));
        let options = Self {
            scene: get("--scene")?.into(),
            geometry: get("--geometry")?.into(),
            out: get("--out")?.into(),
            threads: get("--threads")?.parse()?,
            seed: get("--seed")?.parse()?,
            bounces: flags.get("--bounces").map_or(Ok(2), |v| v.parse())?,
            albedo,
            hash: flags.get("--hash").cloned(),
        };
        if options.threads == 0
            || options.bounces > 64
            || options.seed.unsigned_abs() > 9007199254740991
        {
            return Err("Invalid worker count, bounce depth or seed".into());
        }
        Ok(options)
    }
    fn digest(&self, json: &[u8], binary: &[u8]) -> Result<[u8; 32]> {
        if let Some(hex) = &self.hash {
            if hex.len() != 64 || !hex.bytes().all(|byte| byte.is_ascii_hexdigit()) {
                return Err("Expected 64 hexadecimal digits".into());
            }
            let mut bytes = [0; 32];
            for (i, value) in bytes.iter_mut().enumerate() {
                *value = u8::from_str_radix(&hex[2 * i..2 * i + 2], 16)?
            }
            return Ok(bytes);
        }
        let mut digest = Sha256::new();
        digest.update(b"rust:1:2");
        digest.update(json);
        digest.update(binary);
        digest.update(self.seed.to_le_bytes());
        digest.update(self.bounces.to_le_bytes());
        digest.update([self.albedo as u8]);
        Ok(digest.finalize().into())
    }
}
fn floats(bytes: &mut Vec<u8>, value: Vector) {
    for channel in value.values() {
        // Higher spherical harmonic coefficients can be negative.
        let limit = f64::from(f32::MAX);
        let finite = if channel.is_nan() {
            0.
        } else {
            channel.clamp(-limit, limit)
        };
        bytes.extend((finite as f32).to_le_bytes())
    }
}
fn render(
    options: &Options,
    scene: &Scene,
    binary: &[u8],
    hash: [u8; 32],
) -> Result<(Vec<u8>, u64)> {
    let settings = &scene.settings;
    let keys = &settings.sun_keys;
    if scene.format != 1
        || scene.probes.is_empty()
        || settings.samples == 0
        || settings.spacing <= 0.
        || !(1..=4).contains(&keys.len())
        || keys
            .iter()
            .any(|key| key.name.is_empty() || key.name.len() > 255 || key.direction.length() == 0.)
    {
        return Err("Invalid bake settings".into());
    }
    let geometry = geometry::read(scene, binary, options.albedo)?;
    let tree = occlusion::Tree::new(geometry.faces);
    let vertices = &geometry.vertices;
    let bake = Bake {
        tree: &tree,
        settings,
        seed: options.seed as u32,
        bounces: options.bounces,
        tinted: scene.sources.world.bake.tinted_shadows,
        material: options.albedo,
    };
    let mut bytes = Vec::new();
    let mut rays = atlas::write(&mut bytes, scene, &bake, vertices)?;
    bytes.extend(hash);
    bytes.extend(b"LITE");
    let version = if scene.sources.world.bake.corner_occlusion {
        4
    } else {
        2
    };
    for value in [
        version + usize::from(!scene.sources.paint.is_empty()),
        vertices.len(),
        scene.probes.len(),
        keys.len(),
    ] {
        bytes.extend(u32::try_from(value)?.to_le_bytes())
    }
    for key in keys {
        bytes.push(key.name.len() as u8);
        bytes.extend(key.name.as_bytes())
    }
    for point in &scene.probes {
        floats(&mut bytes, *point)
    }
    let mut indirect = Vec::new();
    for points in scene.probes.chunks(4096).enumerate() {
        let (chunk, positions) = points;
        let samples: Vec<_> = positions
            .par_iter()
            .enumerate()
            .flat_map_iter(|(slot, &point)| {
                let index = chunk * 4096 + slot;
                let bake = &bake;
                keys.iter().map(move |key| {
                    let sample = bake.sample(point, index, key, None, settings.samples);
                    let mut diffuse = sample.bands;
                    let mut count = sample.count;
                    if settings.samples <= 4 && settings.spacing >= 8. {
                        let extra = bake.sample(point, index, key, None, 64);
                        diffuse = extra.bands;
                        count += extra.count;
                    }
                    (sample.bands, diffuse, sample.sun, count)
                })
            })
            .collect();
        for (bands, diffuse, sun, count) in samples {
            rays += count;
            for i in 0..9 {
                floats(&mut bytes, bands[i]);
                floats(&mut indirect, diffuse[i] - sun[i])
            }
        }
    }
    rays += vertex::write(&mut bytes, scene, &bake, vertices);
    bytes.extend(indirect);
    Ok((bytes, rays))
}

fn save(out: &std::path::Path, name: &str, bytes: &[u8]) -> Result<()> {
    use std::io::Write;
    let temp = out.join(format!("{name}.tmp"));
    let mut file = fs::File::create_new(&temp)?;
    let result = file.write_all(bytes);
    drop(file);
    if let Err(error) = result.and_then(|_| fs::rename(&temp, out.join(name))) {
        fs::remove_file(temp)?;
        return Err(error.into());
    }
    Ok(())
}
fn main() -> Result<()> {
    let start = Instant::now();
    let options = Options::read()?;
    let json = fs::read(&options.scene)?;
    let binary = fs::read(&options.geometry)?;
    let scene = serde_json::from_slice(&json)?;
    let hash = options.digest(&json, &binary)?;
    rayon::ThreadPoolBuilder::new()
        .num_threads(options.threads)
        .build_global()?;
    let (bytes, rays) = render(&options, &scene, &binary, hash)?;
    let seconds = start.elapsed().as_secs_f64();
    let digest = Sha256::digest(&bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect::<String>();
    let report = serde_json::json!({
        "baker":"rust", "version":"1","digest":digest, "seconds":seconds,
        "rays":rays,"bounces":options.bounces,"warnings":[]
    });
    fs::create_dir_all(&options.out)?;
    if !options.out.symlink_metadata()?.is_dir() {
        return Err("Expected a bake folder".into());
    }
    save(&options.out, "light.bin", &bytes)?;
    save(&options.out, "report.json", &serde_json::to_vec(&report)?)
}

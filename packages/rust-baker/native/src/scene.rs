use crate::vector::Vector;
use serde::Deserialize;
use std::collections::BTreeMap;

#[derive(Deserialize)]
pub struct Scene {
    pub format: u32,
    pub settings: Settings,
    pub names: Vec<Option<String>>,
    pub ranges: Vec<Range>,
    pub probes: Vec<Vector>,
    pub layout: Vec<Layout>,
    pub sources: Sources,
}
#[derive(Deserialize)]
pub struct Layout {
    pub region: String,
    pub width: usize,
    pub height: usize,
}
#[derive(Deserialize)]
pub struct Range {
    pub first: usize,
    pub length: usize,
    pub owner: Option<u32>,
    pub material: usize,
    pub region: Option<String>,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub samples: u32,
    pub spacing: f64,
    pub sun_keys: Vec<Sun>,
    pub lamps: Vec<Lamp>,
}
#[derive(Deserialize)]
pub struct Sun {
    pub name: String,
    pub direction: Vector,
    pub colour: Vector,
    pub sky: Vector,
}
#[derive(Deserialize)]
pub struct Lamp {
    #[serde(rename = "position3D")]
    pub position: Vector,
    pub colour: Vector,
    pub radius: f64,
    #[serde(default, rename = "directSurfaceOnly")]
    pub surface_only: bool,
}
#[derive(Deserialize)]
pub struct Sources {
    pub anatomy: Option<String>,
    pub assets: usize,
    pub world: World,
    #[serde(default)]
    pub materials: BTreeMap<String, Material>,
    #[serde(default, rename = "paintedLight")]
    pub paint: Vec<Stroke>,
}
#[derive(Deserialize)]
pub struct World {
    #[serde(default)]
    pub bake: Bake,
    pub sectors: Vec<Sector>,
    pub walls: Vec<Wall>,
}
#[derive(Deserialize, Default)]
#[serde(default, rename_all = "camelCase")]
pub struct Bake {
    pub tinted_shadows: bool,
    pub corner_occlusion: bool,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Sector {
    pub id: String,
    pub floor_owner: u32,
    pub ceiling_owner: Option<u32>,
}
#[derive(Deserialize)]
pub struct Wall {
    pub owner: u32,
    pub sector: String,
}
impl World {
    pub fn sector(&self, owner: Option<u32>) -> Option<&str> {
        let id = owner?;
        if let Some(sector) = self
            .sectors
            .iter()
            .find(|s| s.floor_owner == id || s.ceiling_owner == owner)
        {
            return Some(&sector.id);
        }
        self.walls
            .iter()
            .find(|w| w.owner == id)
            .map(|w| w.sector.as_str())
    }
}
#[derive(Deserialize)]
pub struct Stroke {
    #[serde(rename = "position3D")]
    pub position: Vector,
    pub sector: Option<String>,
    pub radius: f64,
    pub strength: f64,
    pub colour: Vector,
    pub mode: String,
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Material {
    linear_colour: Option<Vector>,
    colour: Option<String>,
    opacity: Option<f64>,
}
impl Material {
    fn rgb(&self) -> Option<Vector> {
        if let Some(colour) = self.linear_colour {
            return Some(colour);
        }
        let hex = self.colour.as_ref()?.strip_prefix('#')?;
        if hex.len() != 6 {
            return None;
        }
        let rgb = u32::from_str_radix(hex, 16).ok()?;
        Some(
            Vector::from([
                f64::from(rgb >> 16),
                f64::from((rgb >> 8) & 255),
                f64::from(rgb & 255),
            ]) / 255.,
        )
    }
}
impl Sources {
    pub fn colours(&self, name: &str, albedo: bool) -> (Vector, Option<Vector>) {
        let material = self.materials.get(name);
        let grey = Vector::from([0.6; 3]);
        let rgb = material.and_then(Material::rgb).unwrap_or(grey);
        let filter = match material {
            Some(file) => file.opacity.filter(|&v| v < 1.).map(|v| rgb * (1. - v)),
            None if name == "glass" => Some(Vector::from([0.39, 0.61, 0.7]) * 0.78),
            None => None,
        };
        (
            if albedo {
                Vector::from(rgb.values().map(|v| v.clamp(0., 1.)))
            } else {
                grey
            },
            filter,
        )
    }
}

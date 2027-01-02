use crate::{geometry, scene::Scene, vector::Vector};

fn fixture() -> (Scene, Vec<u8>) {
    let scene=serde_json::from_value(serde_json::json!({
 "format":1, "settings":{"samples":8,"spacing":2,"sunKeys":[],"lamps":[]},
 "names":[null,"wall"],"ranges":[{"first":0,"length":3,"material":1,"owner":11}],
 "layout":[],"probes":[],"sources":{"world":{"walls":[{"owner":11,"sector":"hall"}],"sectors":[]},
 "assets":0,"materials":{"wall":{"colour":"#ff3300","opacity":0.5}}}
 })).unwrap();
    let mut bytes = Vec::from(b"AFLB");
    for word in [1u32, 3, 3, 1, 1] {
        bytes.extend(word.to_le_bytes())
    }
    bytes.resize(24 + 3 * 32, 0);
    for word in [0u32, 1, 2] {
        bytes.extend(word.to_le_bytes())
    }
    bytes.extend(1u16.to_le_bytes());
    (scene, bytes)
}

#[test]
fn moving_owners_leave_vertex_slots_but_never_occlude() {
    let (mut scene, bytes) = fixture();
    let shell = geometry::read(&scene, &bytes, true).unwrap();
    assert_eq!(shell.faces.len(), 1);
    assert_eq!(shell.faces[0].colour, Vector::from([1., 0.2, 0.]));
    assert_eq!(shell.faces[0].filter, Some([0.5, 0.1, 0.].into()));
    scene.sources.anatomy = Some(ANATOMY.into());
    scene.ranges[0].owner = Some(12);
    let moving = geometry::read(&scene, &bytes, true).unwrap();
    assert!(moving.faces.is_empty());
    assert_eq!(moving.vertices.len(), 3);
    scene.ranges[0].owner = None;
    scene.sources.assets = 1;
    let asset = geometry::read(&scene, &bytes, false).unwrap();
    assert_eq!(asset.faces[0].colour, Vector::from([0.6; 3]));
    assert!(asset.vertices.is_empty());
}
#[test]
fn rejects_mismatched_geometry_headers_indices_materials_and_nonfinite_positions() {
    let (scene, bytes) = fixture();
    for i in [0, 4, 8, 12, 16, 20, 120, 132] {
        let mut bad = bytes.clone();
        bad[i] ^= 1;
        assert!(geometry::read(&scene, &bad, false).is_err());
    }
    let mut bad = bytes;
    bad[24..28].copy_from_slice(&f32::NAN.to_le_bytes());
    assert!(geometry::read(&scene, &bad, false).is_err());
}

// GLB with a leaf, shutters, stained glass and a fixed door frame (owners 12–15).
const ANATOMY: &str = concat!(
    "Z2xURgIAAAA4AQAAJAEAAEpTT057ImV4dHJhcyI6eyJvd25lcnMiOnsiYW5hdG9teTpkb29yLWxlYWYi",
    "OjEyLCJhbmF0b215OnNodXR0ZXJzIjoxMywiYW5hdG9teTpzdGFpbmVkLWdsYXNzIjoxNCwiYW5hdG9t",
    "eTpkb29yLWZyYW1lIjoxNX0sImluc3RhbmNlcyI6W3siaWQiOiJkb29yLWxlYWYiLCJraXQiOiJkb29y",
    "LWxlYWYifSx7ImlkIjoic2h1dHRlcnMiLCJraXQiOiJzaHV0dGVycyJ9LHsiaWQiOiJzdGFpbmVkLWds",
    "YXNzIiwia2l0Ijoic3RhaW5lZC1nbGFzcyJ9LHsiaWQiOiJkb29yLWZyYW1lIiwia2l0IjoiZG9vci1m",
    "cmFtZSJ9XX19ICAg",
);
#[test]
fn static_anatomy_casts_shadows_and_filters_light_behind_moving_parts() {
    use crate::{
        occlusion::{Rays, Tree},
        scene::Range,
    };
    let (mut scene, _) = fixture();
    scene.sources.anatomy = Some(ANATOMY.into());
    scene.names.push(Some("frame".into()));
    scene.ranges = (0..4)
        .map(|i| Range {
            first: i * 3,
            length: 3,
            owner: Some(12 + i as u32),
            region: None,
            material: if i == 3 { 2 } else { 1 },
        })
        .collect();
    let mut bytes = Vec::from(b"AFLB");
    for word in [1u32, 12, 12, 4, 4] {
        bytes.extend(word.to_le_bytes())
    }
    for z in [1f32, 2., 3., 4.] {
        for v in [0., 0., z, 1., 0., z, 0., 1., z] {
            bytes.extend(v.to_le_bytes())
        }
    }
    bytes.resize(24 + 12 * 32, 0);
    for word in 0..12u32 {
        bytes.extend(word.to_le_bytes())
    }
    for index in [1u16, 1, 1, 2] {
        bytes.extend(index.to_le_bytes())
    }
    let geometry = geometry::read(&scene, &bytes, true).unwrap();
    assert_eq!(geometry.vertices.len(), 12);
    let tree = Tree::new(geometry.faces);
    let mut rays = Rays {
        tree: &tree,
        count: 0,
    };
    let eye = [0.25, 0.25, 0.].into();
    let ray = [0., 0., 1.].into();
    assert!(!rays.blocked(eye, ray, 2.5));
    assert_eq!(
        rays.transmit(eye, ray, 3.5, [1.; 3].into(), true),
        Some([0.5, 0.1, 0.].into())
    );
    assert_eq!(rays.transmit(eye, ray, 5., [1.; 3].into(), true), None);
}

#[test]
fn rejects_charts_with_no_texel_between_rounded_bounds() {
    use crate::{atlas::Chart, geometry::Vertex, scene::Layout};
    let layout = Layout {
        width: 16,
        height: 16,
        region: "room".into(),
    };
    for axis in 0..2 {
        for (low, high) in [(2.6, 2.9), (2., 2.)] {
            let vertices = [(low, 2.), (high, 4.), (low, 4.)].map(|(u, v)| Vertex {
                point: Vector::ZERO,
                normal: Vector::ZERO,
                uv: if axis == 0 { [u, v] } else { [v, u] },
            });
            assert_eq!(
                Chart::bounds(&vertices, &layout).err(),
                Some("Invalid lightmap coordinates")
            );
        }
    }
}

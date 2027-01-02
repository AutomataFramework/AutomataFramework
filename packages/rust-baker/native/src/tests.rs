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

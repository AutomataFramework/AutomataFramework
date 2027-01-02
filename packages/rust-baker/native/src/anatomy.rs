use serde::Deserialize;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Deserialize, Default)]
#[serde(default)]
struct Extras {
    owners: BTreeMap<String, u32>,
    instances: Vec<Instance>,
}
#[derive(Deserialize)]
struct Instance {
    id: String,
    kit: String,
}
#[derive(Deserialize)]
struct Anatomy {
    #[serde(default)]
    extras: Extras,
}

// Only decode the GLB header and JSON. The binary mesh is already expanded in AFLB.
pub fn moving_owners(source: Option<&str>) -> Result<BTreeSet<u32>, &'static str> {
    let Some(source) = source else {
        return Ok(BTreeSet::new());
    };
    let error = "Invalid anatomy GLB";
    let mut bytes = Vec::new();
    let mut bits = 0u32;
    let mut pending = 0;
    let mut end = 20;
    for ch in source.bytes() {
        let digit = match ch {
            b'A'..=b'Z' => ch - b'A',
            b'a'..=b'z' => ch - b'a' + 26,
            b'0'..=b'9' => ch - b'0' + 52,
            b'+' => 62,
            b'/' => 63,
            _ => return Err(error),
        };
        bits = bits << 6 | u32::from(digit);
        pending += 6;
        if pending < 8 {
            continue;
        }
        pending -= 8;
        bytes.push((bits >> pending) as u8);
        if bytes.len() == 20 {
            if &bytes[..8] != b"glTF\x02\0\0\0" || &bytes[16..20] != b"JSON" {
                return Err(error);
            }
            end += u32::from_le_bytes(bytes[12..16].try_into().unwrap()) as usize;
        }
        if bytes.len() == end {
            break;
        }
    }
    let Anatomy { extras } =
        serde_json::from_slice(bytes.get(20..end).ok_or(error)?).map_err(|_| error)?;
    Ok(extras
        .instances
        .iter()
        .filter(|instance| matches!(instance.kit.as_str(), "door-leaf" | "shutters"))
        .filter_map(|instance| {
            extras
                .owners
                .get(&format!("anatomy:{}", instance.id))
                .copied()
        })
        .collect())
}

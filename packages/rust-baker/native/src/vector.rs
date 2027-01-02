use serde::Deserialize;
use std::ops::{Add, Div, Mul, Sub};

#[derive(Clone, Copy, Debug, Default, Deserialize, PartialEq)]
pub struct Vector {
    pub x: f64,
    pub y: f64,
    pub z: f64,
}

impl From<[f64; 3]> for Vector {
    fn from([x, y, z]: [f64; 3]) -> Self {
        Self { x, y, z }
    }
}
impl Add for Vector {
    type Output = Self;
    fn add(self, b: Self) -> Self {
        [self.x + b.x, self.y + b.y, self.z + b.z].into()
    }
}
impl Sub for Vector {
    type Output = Self;
    fn sub(self, b: Self) -> Self {
        [self.x - b.x, self.y - b.y, self.z - b.z].into()
    }
}
impl Mul<f64> for Vector {
    type Output = Self;
    fn mul(self, b: f64) -> Self {
        [self.x * b, self.y * b, self.z * b].into()
    }
}
impl Mul for Vector {
    type Output = Self;
    fn mul(self, b: Self) -> Self {
        [self.x * b.x, self.y * b.y, self.z * b.z].into()
    }
}
impl Div<f64> for Vector {
    type Output = Self;
    fn div(self, b: f64) -> Self {
        [self.x / b, self.y / b, self.z / b].into()
    }
}
impl Vector {
    pub const ZERO: Self = Self {
        x: 0.,
        y: 0.,
        z: 0.,
    };
    pub fn values(self) -> [f64; 3] {
        [self.x, self.y, self.z]
    }
    pub fn dot(self, b: Self) -> f64 {
        self.x * b.x + self.y * b.y + self.z * b.z
    }
    pub fn cross(self, b: Self) -> Self {
        [
            self.y * b.z - self.z * b.y,
            self.z * b.x - self.x * b.z,
            self.x * b.y - self.y * b.x,
        ]
        .into()
    }
    pub fn radiance(self) -> Self {
        self.values()
            .map(|channel| channel.max(0.).min(f64::from(f32::MAX)))
            .into()
    }
    pub fn length(self) -> f64 {
        self.dot(self).sqrt()
    }
    pub fn unit(self) -> Self {
        let length = self.length();
        if length == 0. { self } else { self / length }
    }
}

// Waves flow from the top and dissolve around the middle. Press S to save a frame.
const SPEED = 1.2;    // how fast the waves travel down
const REACH = 0.68;   // where they fully disappear (0 = top, 1 = bottom)
const SPACING = 0.15; // distance between waves
const GRAIN = 0.08;

let waves;

const vert = `
attribute vec3 aPosition;
attribute vec2 aTexCoord;
uniform mat4 uModelViewMatrix, uProjectionMatrix;
varying vec2 uv;
void main() {
  uv = aTexCoord;
  gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
}`;

const frag = `
precision highp float;
varying vec2 uv;
uniform float t, speed, reach, spacing, grain;

vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

vec3 palette(float v) {
  vec3 c = hex(35.,34.,48.);
  c = mix(c, hex(45.,40.,110.),  smoothstep(0.03, 0.17, v));
  c = mix(c, hex(58.,70.,255.),  smoothstep(0.17, 0.31, v));
  c = mix(c, hex(38.,56.,44.),   smoothstep(0.34, 0.43, v));
  c = mix(c, hex(120.,235.,185.),smoothstep(0.47, 0.62, v));
  c = mix(c, hex(255.,229.,138.),smoothstep(0.62, 0.71, v));
  c = mix(c, hex(255.,106.,61.), smoothstep(0.71, 0.80, v));
  c = mix(c, hex(255.,50.,66.),  smoothstep(0.80, 0.90, v));
  return c;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  float x = uv.x, y = uv.y;
  // the wavy shape of each band, gently swaying
  float w = -0.045 * cos((x - 0.35) * 10.1 + 0.5 * sin(t * 0.5))
            + 0.014 * sin(x * 21.0 - t * 0.9);
  float yy = y - w;

  float band = 0.5 + 0.5 * cos(yy / spacing * 6.28318 - t * speed * 2.0);
  float fall = pow(clamp(1.0 - yy / reach, 0.0, 1.0), 0.85);
  float side = exp(-pow((x - 0.5) / 0.46, 6.0));
  float v = band * fall * side * 1.15;

  vec3 col = palette(v) + (hash(gl_FragCoord.xy) - 0.5) * grain * (0.4 + v * 2.0);
  gl_FragColor = vec4(col, 1.0);
}`;

function setup() {
  createCanvas(windowWidth, windowHeight, WEBGL);
  noStroke();
  waves = createShader(vert, frag);
}

function draw() {
  shader(waves);
  waves.setUniform('t', millis() / 1000);
  waves.setUniform('speed', SPEED);
  waves.setUniform('reach', REACH);
  waves.setUniform('spacing', SPACING);
  waves.setUniform('grain', GRAIN);
  plane(width, height);
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}

function keyPressed() {
  if (key === 's' || key === 'S') saveCanvas('waves', 'png');
}

import React, { useRef, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// --- FRAGMENT SHADER ---
// This is the core visual engine of our hero section.
// It takes normalized screen coordinates (uv) and time, and outputs a color.
const fragmentShader = `
  // We receive these uniforms from our material setup
  uniform float u_time;
  uniform vec2 u_resolution;
  uniform vec2 u_mouse;

  // A 2D random function for grain/noise
  float random(vec2 st) {
      return fract(sin(dot(st.xy, vec2(12.9898,78.233))) * 43758.5453123);
  }

  // 2D Noise based on Morgan McGuire @morgan3d
  float noise(in vec2 st) {
      vec2 i = floor(st);
      vec2 f = fract(st);

      // Four corners in 2D of a tile
      float a = random(i);
      float b = random(i + vec2(1.0, 0.0));
      float c = random(i + vec2(0.0, 1.0));
      float d = random(i + vec2(1.0, 1.0));

      // Smooth Interpolation
      vec2 u = f * f * (3.0 - 2.0 * f);

      // Mix 4 corners percentages
      return mix(a, b, u.x) +
              (c - a)* u.y * (1.0 - u.x) +
              (d - b) * u.x * u.y;
  }

  // Fractional Brownian Motion (fBM) - adding multiple layers of noise
  #define OCTAVES 5
  float fbm(in vec2 st) {
      float value = 0.0;
      float amplitude = .5;
      float frequency = 0.;
      
      // Loop of octaves
      for (int i = 0; i < OCTAVES; i++) {
          value += amplitude * noise(st);
          st *= 2.;
          amplitude *= .5;
      }
      return value;
  }

  void main() {
      // Normalize pixel coordinates (from 0 to 1)
      vec2 uv = gl_FragCoord.xy / u_resolution.xy;
      
      // Correct aspect ratio so our shapes don't stretch
      vec2 aspect_uv = uv;
      aspect_uv.x *= u_resolution.x / u_resolution.y;

      // Calculate distance from mouse to current pixel to create a "leaning" effect
      // u_mouse is normalized 0-1, so we also need to apply aspect ratio to it
      vec2 mouse_pos = u_mouse;
      mouse_pos.x *= u_resolution.x / u_resolution.y;
      
      float dist_to_mouse = distance(aspect_uv, mouse_pos);
      
      // We'll create a subtle distortion based on the mouse proximity
      // The closer the mouse, the more we push the UVs
      vec2 distorted_uv = aspect_uv;
      float mouse_influence = exp(-dist_to_mouse * 3.0); // exponential falloff
      distorted_uv += (aspect_uv - mouse_pos) * mouse_influence * 0.1;

      // Base time variable, scaled down so it's not too fast
      float t = u_time * 0.2;
      
      // Create a swirling domain distortion by passing fbm into fbm
      vec2 q = vec2(0.);
      q.x = fbm(distorted_uv + 0.00 * t);
      q.y = fbm(distorted_uv + vec2(1.0));

      vec2 r = vec2(0.);
      r.x = fbm(distorted_uv + 1.0 * q + vec2(1.7, 9.2) + 0.15 * t);
      r.y = fbm(distorted_uv + 1.0 * q + vec2(8.3, 2.8) + 0.126 * t);

      float f = fbm(distorted_uv + r);

      // --- COLOR PALETTE ---
      // We blend between a deep base color, a mid tone, and a highlight
      // Base: Deep dark blue
      vec3 color_base = vec3(0.05, 0.05, 0.15);
      // Mid: Teal / Cyan
      vec3 color_mid = vec3(0.1, 0.6, 0.6);
      // Highlight: Violet / Pink
      vec3 color_high = vec3(0.6, 0.2, 0.8);

      // Mix colors based on our noise function 'f' and the distortion vectors 'q' and 'r'
      vec3 color = mix(color_base, color_mid, clamp((f * f) * 4.0, 0.0, 1.0));
      color = mix(color, color_high, clamp(length(q), 0.0, 1.0));
      color = mix(color, vec3(0.1, 0.1, 0.3), clamp(length(r.x), 0.0, 1.0)); // Add some dark swirls
      
      // Emphasize the flow by cubing the noise value
      color *= f * f * f + 0.6;
      
      // --- SUBTLE FILM GRAIN ---
      // Adding noise to the final color prevents banding in gradients
      // and gives it a nice premium, tactile feel.
      float grain = random(uv * (u_time + 1.0)) * 0.05;
      color += grain;

      // Output to screen
      gl_FragColor = vec4(color, 1.0);
  }
`;

// --- VERTEX SHADER ---
// Our geometry is just a flat plane filling the screen, so the vertex shader is extremely simple.
// It just passes the position data straight through.
const vertexShader = `
  void main() {
    // Standard projection for a 2D plane
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export default function ShaderHero({ isPaused }) {
  const meshRef = useRef();
  
  // We use useMemo to only create the material once.
  // Uniforms are passed to the shader to drive time, resolution, and mouse position.
  const uniforms = useMemo(
    () => ({
      u_time: { value: 0.0 },
      u_resolution: { value: new THREE.Vector2(1, 1) }, // Default to 1x1, updated in frame
      u_mouse: { value: new THREE.Vector2(0.5, 0.5) }, // Default center
    }),
    []
  );

  const { viewport, size } = useThree();

  useFrame((state) => {
    // If the tab is hidden (isPaused is true), we don't update time or uniforms.
    // This saves CPU/GPU cycles when the user isn't looking at the page.
    if (isPaused || !meshRef.current) return;

    const material = meshRef.current.material;
    
    // Update time uniform for the fluid animation
    material.uniforms.u_time.value = state.clock.getElapsedTime();
    
    // Update resolution based on canvas size (multiplied by pixel ratio)
    material.uniforms.u_resolution.value.set(
      size.width * state.gl.getPixelRatio(),
      size.height * state.gl.getPixelRatio()
    );

    // Map mouse from -1/1 (Three.js standard) to 0/1 (easier for our shader)
    // state.pointer is normalized -1 to 1 with 0,0 at center
    material.uniforms.u_mouse.value.set(
      (state.pointer.x + 1) / 2,
      (state.pointer.y + 1) / 2
    );
  });

  return (
    <mesh ref={meshRef} scale={[viewport.width, viewport.height, 1]}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
      />
    </mesh>
  );
}

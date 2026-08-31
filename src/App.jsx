import React, { useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import ShaderHero from './components/ShaderHero';

function App() {
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // --- ACCESSIBILITY & PERFORMANCE HOOKS ---
  useEffect(() => {
    // 1. Tab Visibility: Pause animation when tab is hidden
    const handleVisibilityChange = () => {
      setIsPaused(document.hidden);
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // 2. Reduced Motion: Respect user OS preferences
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(motionQuery.matches);
    
    const handleMotionChange = (e) => setPrefersReducedMotion(e.matches);
    motionQuery.addEventListener('change', handleMotionChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery.removeEventListener('change', handleMotionChange);
    };
  }, []);

  return (
    <div className="app-container">
      {/* BACKGROUND: Shader or Fallback */}
      <div className="canvas-container">
        {prefersReducedMotion ? (
          // STATIC FALLBACK for reduced-motion users
          // A CSS gradient matching the shader's color palette
          <div className="fallback-gradient" />
        ) : (
          // WEBGL CANVAS
          // dpr={[1, 2]} limits device pixel ratio to max 2 to prevent performance drops on 4k/Retina
          <Canvas dpr={[1, 2]} camera={{ position: [0, 0, 1] }}>
            <ShaderHero isPaused={isPaused} />
          </Canvas>
        )}
      </div>

      {/* FOREGROUND: Hero Content */}
      <div className="hero-content">
        <header className="nav-bar">
          <div className="logo">Hitesh Portfolio</div>
          <nav>
            <a href="#work">Work</a>
            <a href="#about">About</a>
            <a href="#contact">Contact</a>
          </nav>
        </header>

        <main className="hero-main">
          <h1>Building Digital Experiences</h1>
          <p>Hi, I'm Hitesh. I craft visually stunning, highly interactive front-end web applications with modern technologies like React, WebGL, and Next.js.</p>
          <div className="cta-buttons">
            <button className="primary-btn">View My Work</button>
            <button className="secondary-btn">Get In Touch</button>
          </div>
        </main>
      </div>
    </div>
  );
}

export default App;

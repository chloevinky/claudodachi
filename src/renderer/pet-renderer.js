class PetRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mood = 'happy';
    this.frame = 0;
    this.bounceFrame = 0;
    this.bouncing = false;
    this.particles = [];
    this.animating = true;
    this.animate();
  }

  setMood(mood) {
    this.mood = mood;
  }

  triggerBounce() {
    this.bouncing = true;
    this.bounceFrame = 0;
  }

  animate() {
    if (!this.animating) return;
    this.frame++;
    this.draw();
    requestAnimationFrame(() => this.animate());
  }

  stop() {
    this.animating = false;
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Calculate pet position with float/bounce
    let cx = w / 2;
    let cy = h / 2 + 10;

    // Idle float
    const floatY = Math.sin(this.frame * 0.03) * 5;
    cy += floatY;

    // Bounce animation
    if (this.bouncing) {
      this.bounceFrame++;
      const bounceProgress = this.bounceFrame / 20;
      if (bounceProgress < 1) {
        cy -= Math.sin(bounceProgress * Math.PI) * 25;
      } else {
        this.bouncing = false;
      }
    }

    // Draw ambient particles
    this.drawParticles(ctx, w, h);

    // Draw shadow
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2 + 55, 30, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fill();

    // Draw body based on mood
    this.drawBody(ctx, cx, cy);
    this.drawFace(ctx, cx, cy);

    // Spawn mood particles
    if (this.frame % 30 === 0) {
      this.spawnMoodParticle(cx, cy);
    }
  }

  drawBody(ctx, cx, cy) {
    const colors = {
      happy: '#e94560',
      excited: '#ff6b6b',
      sad: '#7b8794',
      hungry: '#f5a623',
      sleepy: '#9b8ec2',
      critical: '#ff3333'
    };
    const color = colors[this.mood] || colors.happy;

    // Main body - blob shape
    ctx.beginPath();
    const wobble = Math.sin(this.frame * 0.05) * 2;

    // Body
    ctx.ellipse(cx, cy, 35 + wobble, 38 - wobble, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Shiny spot
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy - 14, 8, 10, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fill();

    // Little feet
    const footBob = Math.sin(this.frame * 0.06) * 3;
    ctx.beginPath();
    ctx.ellipse(cx - 15, cy + 35 + footBob, 10, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(cx + 15, cy + 35 - footBob, 10, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Cheeks
    if (this.mood === 'happy' || this.mood === 'excited') {
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy + 5, 7, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,150,150,0.4)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 22, cy + 5, 7, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,150,150,0.4)';
      ctx.fill();
    }
  }

  drawFace(ctx, cx, cy) {
    const eyeY = cy - 5;
    const eyeSpacing = 12;

    switch (this.mood) {
      case 'happy':
      case 'excited':
        // Happy eyes (curved)
        this.drawArcEye(ctx, cx - eyeSpacing, eyeY, false);
        this.drawArcEye(ctx, cx + eyeSpacing, eyeY, false);
        // Smile
        ctx.beginPath();
        ctx.arc(cx, cy + 8, 8, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;

      case 'sad':
        // Sad eyes
        this.drawDotEye(ctx, cx - eyeSpacing, eyeY);
        this.drawDotEye(ctx, cx + eyeSpacing, eyeY);
        // Frown
        ctx.beginPath();
        ctx.arc(cx, cy + 16, 7, Math.PI + 0.3, -0.3);
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Tear
        if (this.frame % 60 < 30) {
          ctx.beginPath();
          ctx.ellipse(cx + eyeSpacing + 4, eyeY + 8, 2, 3, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(100,180,255,0.6)';
          ctx.fill();
        }
        break;

      case 'hungry':
        // Wide eyes
        this.drawDotEye(ctx, cx - eyeSpacing, eyeY, 4);
        this.drawDotEye(ctx, cx + eyeSpacing, eyeY, 4);
        // Open mouth
        ctx.beginPath();
        ctx.ellipse(cx, cy + 10, 6, 8, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#1a1a2e';
        ctx.fill();
        break;

      case 'sleepy':
        // Droopy eyes
        ctx.beginPath();
        ctx.moveTo(cx - eyeSpacing - 5, eyeY);
        ctx.lineTo(cx - eyeSpacing + 5, eyeY + 2);
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + eyeSpacing - 5, eyeY + 2);
        ctx.lineTo(cx + eyeSpacing + 5, eyeY);
        ctx.stroke();
        // Sleepy mouth
        ctx.beginPath();
        ctx.ellipse(cx, cy + 10, 4, 3, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#1a1a2e';
        ctx.fill();
        break;

      case 'critical':
        // Distressed eyes (X shapes)
        const shake = Math.sin(this.frame * 0.3) * 2;
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2.5;
        for (const ex of [cx - eyeSpacing + shake, cx + eyeSpacing + shake]) {
          ctx.beginPath();
          ctx.moveTo(ex - 4, eyeY - 4);
          ctx.lineTo(ex + 4, eyeY + 4);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ex + 4, eyeY - 4);
          ctx.lineTo(ex - 4, eyeY + 4);
          ctx.stroke();
        }
        // Wavy mouth
        ctx.beginPath();
        ctx.moveTo(cx - 10, cy + 10);
        for (let i = 0; i < 20; i++) {
          ctx.lineTo(cx - 10 + i, cy + 10 + Math.sin(i * 0.8 + this.frame * 0.2) * 3);
        }
        ctx.strokeStyle = '#1a1a2e';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
    }
  }

  drawArcEye(ctx, x, y) {
    ctx.beginPath();
    ctx.arc(x, y, 5, Math.PI + 0.2, -0.2);
    ctx.strokeStyle = '#1a1a2e';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  drawDotEye(ctx, x, y, radius = 3) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#1a1a2e';
    ctx.fill();
    // Shine
    ctx.beginPath();
    ctx.arc(x + 1, y - 1, radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fill();
  }

  spawnMoodParticle(cx, cy) {
    const types = {
      happy: { char: '♪', color: 'rgba(255,200,100,0.8)' },
      excited: { char: '★', color: 'rgba(255,255,100,0.8)' },
      sad: { char: '•', color: 'rgba(100,150,255,0.5)' },
      hungry: { char: '·', color: 'rgba(245,166,35,0.5)' },
      sleepy: { char: 'z', color: 'rgba(155,142,194,0.6)' },
      critical: { char: '!', color: 'rgba(255,50,50,0.8)' }
    };
    const type = types[this.mood] || types.happy;

    this.particles.push({
      x: cx + (Math.random() - 0.5) * 50,
      y: cy - 30,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -0.5 - Math.random() * 0.5,
      char: type.char,
      color: type.color,
      life: 60,
      maxLife: 60
    });

    // Limit particles
    if (this.particles.length > 15) {
      this.particles.shift();
    }
  }

  drawParticles(ctx, w, h) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life--;

      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      const alpha = p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.char, p.x, p.y);
      ctx.globalAlpha = 1;
    }
  }
}

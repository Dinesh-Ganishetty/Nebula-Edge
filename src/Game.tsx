import { useEffect, useRef, useState } from "react";
import * as THREE from "three";

type GameState = "menu" | "playing" | "gameover";

export default function Game() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [gameState, setGameState] = useState<GameState>("menu");
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const s = localStorage.getItem("starblaze_high");
    return s ? parseInt(s) : 0;
  });
  const [health, setHealth] = useState(100);
  const gameStateRef = useRef<GameState>("menu");
  const scoreRef = useRef(0);
  const healthRef = useRef(100);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    if (!mountRef.current) return;
    const mount = mountRef.current;

    // Scene setup
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000010, 0.008);

    const camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      2000
    );
    camera.position.set(0, 3, 10);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000010);
    mount.appendChild(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0x404060, 1);
    scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(5, 10, 5);
    scene.add(dirLight);
    const pointLight = new THREE.PointLight(0x00ffff, 2, 50);
    pointLight.position.set(0, 5, 0);
    scene.add(pointLight);

    // Starfield
    const starGeo = new THREE.BufferGeometry();
    const starCount = 2000;
    const starPositions = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 400;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 400;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 400;
      const c = new THREE.Color().setHSL(Math.random() * 0.3 + 0.5, 0.8, 0.7);
      starColors[i * 3] = c.r;
      starColors[i * 3 + 1] = c.g;
      starColors[i * 3 + 2] = c.b;
    }
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 0.8,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Distant nebula planes (color glow)
    const nebulaGeo = new THREE.SphereGeometry(150, 32, 32);
    const nebulaMat = new THREE.MeshBasicMaterial({
      color: 0x220044,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.4,
    });
    const nebula = new THREE.Mesh(nebulaGeo, nebulaMat);
    scene.add(nebula);

    // Player ship
    const shipGroup = new THREE.Group();
    const bodyGeo = new THREE.ConeGeometry(0.5, 2, 8);
    bodyGeo.rotateX(Math.PI / 2);
    const bodyMat = new THREE.MeshPhongMaterial({
      color: 0x00ffff,
      emissive: 0x004466,
      shininess: 100,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    shipGroup.add(body);

    // Wings
    const wingGeo = new THREE.BoxGeometry(2.5, 0.1, 0.8);
    const wingMat = new THREE.MeshPhongMaterial({
      color: 0x0088ff,
      emissive: 0x002244,
    });
    const wings = new THREE.Mesh(wingGeo, wingMat);
    wings.position.z = 0.2;
    shipGroup.add(wings);

    // Engine glow
    const engineGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const engineMat = new THREE.MeshBasicMaterial({ color: 0xff4400 });
    const engine1 = new THREE.Mesh(engineGeo, engineMat);
    engine1.position.set(-0.8, 0, 0.6);
    engine1.scale.set(0.5, 0.5, 1.5);
    shipGroup.add(engine1);
    const engine2 = engine1.clone();
    engine2.position.set(0.8, 0, 0.6);
    shipGroup.add(engine2);

    // Cockpit
    const cockpitGeo = new THREE.SphereGeometry(0.3, 8, 8);
    const cockpitMat = new THREE.MeshPhongMaterial({
      color: 0xffff00,
      emissive: 0x444400,
      transparent: true,
      opacity: 0.8,
    });
    const cockpit = new THREE.Mesh(cockpitGeo, cockpitMat);
    cockpit.position.set(0, 0.2, -0.3);
    shipGroup.add(cockpit);

    shipGroup.position.set(0, 0, 0);
    scene.add(shipGroup);

    // Game state objects
    type Bullet = { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number };
    type Asteroid = {
      mesh: THREE.Mesh;
      velocity: THREE.Vector3;
      rotSpeed: THREE.Vector3;
      radius: number;
      hp: number;
    };
    type Enemy = {
      mesh: THREE.Group;
      velocity: THREE.Vector3;
      shootCooldown: number;
      hp: number;
    };
    type EnemyBullet = { mesh: THREE.Mesh; velocity: THREE.Vector3; life: number };
    type Particle = {
      mesh: THREE.Mesh;
      velocity: THREE.Vector3;
      life: number;
      maxLife: number;
    };
    type PowerUp = { mesh: THREE.Mesh; type: "health" | "rapid"; life: number };

    const bullets: Bullet[] = [];
    const asteroids: Asteroid[] = [];
    const enemies: Enemy[] = [];
    const enemyBullets: EnemyBullet[] = [];
    const particles: Particle[] = [];
    const powerUps: PowerUp[] = [];

    // Input
    const keys: Record<string, boolean> = {};
    const mouse = { x: 0, y: 0 };
    let shootCooldown = 0;
    let rapidFire = 0;
    let invuln = 0;
    let spawnTimer = 0;
    let enemySpawnTimer = 3;

    const onKeyDown = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = true;
      if (e.key === " ") e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("mousemove", onMouseMove);

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);

    // Helpers
    const createAsteroid = (z: number) => {
      const radius = 0.8 + Math.random() * 1.5;
      const geo = new THREE.IcosahedronGeometry(radius, 0);
      // Distort vertices for jagged look
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        v.multiplyScalar(0.8 + Math.random() * 0.4);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      const mat = new THREE.MeshPhongMaterial({
        color: new THREE.Color().setHSL(0.05 + Math.random() * 0.1, 0.6, 0.4),
        flatShading: true,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 30,
        (Math.random() - 0.5) * 15,
        z
      );
      scene.add(mesh);
      asteroids.push({
        mesh,
        velocity: new THREE.Vector3(0, 0, 0.15 + Math.random() * 0.15),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 0.03,
          (Math.random() - 0.5) * 0.03,
          (Math.random() - 0.5) * 0.03
        ),
        radius,
        hp: Math.ceil(radius * 2),
      });
    };

    const createEnemy = () => {
      const group = new THREE.Group();
      const eBody = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.8, 0),
        new THREE.MeshPhongMaterial({
          color: 0xff0066,
          emissive: 0x660022,
          flatShading: true,
        })
      );
      group.add(eBody);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.2, 0.1, 8, 16),
        new THREE.MeshPhongMaterial({ color: 0xffaa00, emissive: 0x664400 })
      );
      ring.rotation.x = Math.PI / 2;
      group.add(ring);
      group.position.set(
        (Math.random() - 0.5) * 20,
        (Math.random() - 0.5) * 10,
        -80
      );
      scene.add(group);
      enemies.push({
        mesh: group,
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * 0.05,
          (Math.random() - 0.5) * 0.05,
          0.1 + Math.random() * 0.1
        ),
        shootCooldown: 1 + Math.random() * 2,
        hp: 3,
      });
    };

    const spawnExplosion = (pos: THREE.Vector3, color: number, count = 20) => {
      for (let i = 0; i < count; i++) {
        const geo = new THREE.SphereGeometry(0.1 + Math.random() * 0.15, 4, 4);
        const mat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        scene.add(mesh);
        const v = new THREE.Vector3(
          (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 0.4
        );
        particles.push({ mesh, velocity: v, life: 1, maxLife: 1 });
      }
    };

    const spawnPowerUp = (pos: THREE.Vector3) => {
      const type: "health" | "rapid" = Math.random() > 0.5 ? "health" : "rapid";
      const color = type === "health" ? 0x00ff44 : 0xffaa00;
      const geo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
      const mat = new THREE.MeshPhongMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.5,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(pos);
      scene.add(mesh);
      powerUps.push({ mesh, type, life: 10 });
    };

    const shoot = () => {
      const geo = new THREE.CylinderGeometry(0.08, 0.08, 0.8, 6);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({ color: 0x00ffff });
      const createBullet = (offsetX: number) => {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(shipGroup.position);
        mesh.position.x += offsetX;
        mesh.position.z -= 1;
        scene.add(mesh);
        bullets.push({
          mesh,
          velocity: new THREE.Vector3(0, 0, -1.2),
          life: 2,
        });
      };
      createBullet(-0.8);
      createBullet(0.8);
      if (rapidFire > 0) createBullet(0);
    };

    // Initial asteroids
    for (let i = 0; i < 15; i++) {
      createAsteroid(-20 - Math.random() * 80);
    }

    const resetGame = () => {
      // Clear all entities
      [...asteroids, ...enemies, ...bullets, ...enemyBullets, ...particles, ...powerUps].forEach(
        (o: any) => scene.remove(o.mesh)
      );
      asteroids.length = 0;
      enemies.length = 0;
      bullets.length = 0;
      enemyBullets.length = 0;
      particles.length = 0;
      powerUps.length = 0;
      for (let i = 0; i < 15; i++) {
        createAsteroid(-20 - Math.random() * 80);
      }
      shipGroup.position.set(0, 0, 0);
      healthRef.current = 100;
      scoreRef.current = 0;
      setHealth(100);
      setScore(0);
      rapidFire = 0;
      invuln = 0;
      spawnTimer = 0;
      enemySpawnTimer = 3;
    };

    (window as any).__resetGame = resetGame;

    const clock = new THREE.Clock();
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);

      // Rotate stars/nebula slowly
      stars.rotation.y += 0.0002;
      nebula.rotation.y += 0.0001;

      // Engine flicker
      const flicker = 0.7 + Math.random() * 0.5;
      engine1.scale.z = 1.5 * flicker;
      engine2.scale.z = 1.5 * flicker;

      if (gameStateRef.current === "playing") {
        // Ship movement
        const speed = 12;
        let dx = 0,
          dy = 0;
        if (keys["a"] || keys["arrowleft"]) dx -= 1;
        if (keys["d"] || keys["arrowright"]) dx += 1;
        if (keys["w"] || keys["arrowup"]) dy += 1;
        if (keys["s"] || keys["arrowdown"]) dy -= 1;

        // Mouse influence
        const targetX = mouse.x * 10;
        const targetY = mouse.y * 5;
        shipGroup.position.x += (targetX - shipGroup.position.x) * 0.08;
        shipGroup.position.y += (targetY - shipGroup.position.y) * 0.08;
        shipGroup.position.x += dx * speed * dt;
        shipGroup.position.y += dy * speed * dt;
        shipGroup.position.x = Math.max(-12, Math.min(12, shipGroup.position.x));
        shipGroup.position.y = Math.max(-6, Math.min(6, shipGroup.position.y));

        // Ship tilt
        shipGroup.rotation.z = -dx * 0.4 + (targetX - shipGroup.position.x) * 0.05;
        shipGroup.rotation.x = dy * 0.2 + (targetY - shipGroup.position.y) * -0.05;

        // Camera follow
        camera.position.x = shipGroup.position.x * 0.3;
        camera.position.y = 3 + shipGroup.position.y * 0.3;
        camera.lookAt(shipGroup.position.x * 0.5, shipGroup.position.y * 0.5, -5);

        // Shooting
        shootCooldown -= dt;
        const fireRate = rapidFire > 0 ? 0.1 : 0.2;
        if ((keys[" "] || keys["spacebar"]) && shootCooldown <= 0) {
          shoot();
          shootCooldown = fireRate;
        }
        if (rapidFire > 0) rapidFire -= dt;
        if (invuln > 0) invuln -= dt;

        // Blink ship when invulnerable
        shipGroup.visible = invuln <= 0 || Math.floor(invuln * 20) % 2 === 0;

        // Spawn asteroids
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          createAsteroid(-100);
          spawnTimer = 0.4 + Math.random() * 0.3;
        }

        // Spawn enemies
        enemySpawnTimer -= dt;
        if (enemySpawnTimer <= 0) {
          createEnemy();
          enemySpawnTimer = 4 + Math.random() * 3;
        }

        // Update bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.mesh.position.add(b.velocity);
          b.life -= dt;
          if (b.life <= 0 || b.mesh.position.z < -120) {
            scene.remove(b.mesh);
            bullets.splice(i, 1);
          }
        }

        // Update enemy bullets
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
          const b = enemyBullets[i];
          b.mesh.position.add(b.velocity);
          b.life -= dt;
          // Collide with player
          if (invuln <= 0 && b.mesh.position.distanceTo(shipGroup.position) < 1) {
            healthRef.current -= 10;
            setHealth(healthRef.current);
            invuln = 1;
            spawnExplosion(b.mesh.position, 0xff4444, 10);
            scene.remove(b.mesh);
            enemyBullets.splice(i, 1);
            continue;
          }
          if (b.life <= 0 || b.mesh.position.z > 20) {
            scene.remove(b.mesh);
            enemyBullets.splice(i, 1);
          }
        }

        // Update asteroids
        for (let i = asteroids.length - 1; i >= 0; i--) {
          const a = asteroids[i];
          a.mesh.position.add(a.velocity);
          a.mesh.rotation.x += a.rotSpeed.x;
          a.mesh.rotation.y += a.rotSpeed.y;
          a.mesh.rotation.z += a.rotSpeed.z;

          // Collide with bullets
          let hit = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            if (a.mesh.position.distanceTo(bullets[j].mesh.position) < a.radius + 0.3) {
              scene.remove(bullets[j].mesh);
              bullets.splice(j, 1);
              a.hp -= 1;
              spawnExplosion(a.mesh.position, 0xffaa00, 5);
              if (a.hp <= 0) {
                hit = true;
                scoreRef.current += Math.ceil(a.radius * 10);
                setScore(scoreRef.current);
                spawnExplosion(a.mesh.position, 0xff6600, 25);
                if (Math.random() < 0.15) spawnPowerUp(a.mesh.position.clone());
              }
              break;
            }
          }
          if (hit) {
            scene.remove(a.mesh);
            asteroids.splice(i, 1);
            continue;
          }

          // Collide with player
          if (invuln <= 0 && a.mesh.position.distanceTo(shipGroup.position) < a.radius + 0.8) {
            healthRef.current -= 20;
            setHealth(healthRef.current);
            invuln = 1.5;
            spawnExplosion(a.mesh.position, 0xff3300, 30);
            scene.remove(a.mesh);
            asteroids.splice(i, 1);
            continue;
          }

          if (a.mesh.position.z > 15) {
            scene.remove(a.mesh);
            asteroids.splice(i, 1);
          }
        }

        // Update enemies
        for (let i = enemies.length - 1; i >= 0; i--) {
          const e = enemies[i];
          e.mesh.position.add(e.velocity);
          e.mesh.rotation.y += 0.05;
          // Drift toward player slightly
          e.velocity.x += (shipGroup.position.x - e.mesh.position.x) * 0.0005;
          e.velocity.y += (shipGroup.position.y - e.mesh.position.y) * 0.0005;
          e.velocity.x = Math.max(-0.1, Math.min(0.1, e.velocity.x));
          e.velocity.y = Math.max(-0.1, Math.min(0.1, e.velocity.y));

          // Shoot at player
          e.shootCooldown -= dt;
          if (e.shootCooldown <= 0 && e.mesh.position.z < 5 && e.mesh.position.z > -50) {
            const geo = new THREE.SphereGeometry(0.2, 6, 6);
            const mat = new THREE.MeshBasicMaterial({ color: 0xff0066 });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(e.mesh.position);
            const dir = shipGroup.position.clone().sub(e.mesh.position).normalize();
            scene.add(mesh);
            enemyBullets.push({
              mesh,
              velocity: dir.multiplyScalar(0.4),
              life: 3,
            });
            e.shootCooldown = 1.5 + Math.random() * 1.5;
          }

          // Collide with bullets
          let killed = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            if (e.mesh.position.distanceTo(bullets[j].mesh.position) < 1.2) {
              scene.remove(bullets[j].mesh);
              bullets.splice(j, 1);
              e.hp -= 1;
              spawnExplosion(e.mesh.position, 0xff0066, 5);
              if (e.hp <= 0) {
                killed = true;
                scoreRef.current += 50;
                setScore(scoreRef.current);
                spawnExplosion(e.mesh.position, 0xff00ff, 40);
                if (Math.random() < 0.4) spawnPowerUp(e.mesh.position.clone());
              }
              break;
            }
          }
          if (killed) {
            scene.remove(e.mesh);
            enemies.splice(i, 1);
            continue;
          }

          // Collide with player
          if (invuln <= 0 && e.mesh.position.distanceTo(shipGroup.position) < 1.8) {
            healthRef.current -= 30;
            setHealth(healthRef.current);
            invuln = 1.5;
            spawnExplosion(e.mesh.position, 0xff00ff, 40);
            scene.remove(e.mesh);
            enemies.splice(i, 1);
            continue;
          }

          if (e.mesh.position.z > 15) {
            scene.remove(e.mesh);
            enemies.splice(i, 1);
          }
        }

        // Update power-ups
        for (let i = powerUps.length - 1; i >= 0; i--) {
          const p = powerUps[i];
          p.mesh.position.z += 0.15;
          p.mesh.rotation.x += 0.05;
          p.mesh.rotation.y += 0.05;
          p.life -= dt;

          if (p.mesh.position.distanceTo(shipGroup.position) < 1.2) {
            if (p.type === "health") {
              healthRef.current = Math.min(100, healthRef.current + 30);
              setHealth(healthRef.current);
              spawnExplosion(p.mesh.position, 0x00ff44, 20);
            } else {
              rapidFire = 8;
              spawnExplosion(p.mesh.position, 0xffaa00, 20);
            }
            scene.remove(p.mesh);
            powerUps.splice(i, 1);
            continue;
          }
          if (p.life <= 0 || p.mesh.position.z > 15) {
            scene.remove(p.mesh);
            powerUps.splice(i, 1);
          }
        }

        // Check death
        if (healthRef.current <= 0) {
          spawnExplosion(shipGroup.position, 0x00ffff, 60);
          gameStateRef.current = "gameover";
          setGameState("gameover");
          if (scoreRef.current > highScore) {
            setHighScore(scoreRef.current);
            localStorage.setItem("starblaze_high", scoreRef.current.toString());
          }
        }
      }

      // Update particles always
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.mesh.position.add(p.velocity);
        p.life -= dt;
        const t = p.life / p.maxLife;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, t);
        p.mesh.scale.setScalar(Math.max(0.1, t));
        if (p.life <= 0) {
          scene.remove(p.mesh);
          particles.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startGame = () => {
    (window as any).__resetGame?.();
    setGameState("playing");
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      <div ref={mountRef} className="absolute inset-0" />

      {/* HUD */}
      {gameState === "playing" && (
        <div className="absolute inset-0 pointer-events-none">
          {/* Crosshair */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="w-8 h-8 border-2 border-cyan-400/60 rounded-full" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-cyan-400 rounded-full" />
          </div>

          {/* Top HUD */}
          <div className="absolute top-0 left-0 right-0 p-6 flex justify-between items-start">
            <div className="bg-black/60 backdrop-blur-md border border-cyan-500/50 rounded-lg px-4 py-2">
              <div className="text-cyan-400 text-xs font-mono tracking-wider">SCORE</div>
              <div className="text-white text-2xl font-bold font-mono">
                {score.toString().padStart(6, "0")}
              </div>
            </div>
            <div className="bg-black/60 backdrop-blur-md border border-purple-500/50 rounded-lg px-4 py-2 text-right">
              <div className="text-purple-400 text-xs font-mono tracking-wider">HIGH SCORE</div>
              <div className="text-white text-xl font-bold font-mono">
                {Math.max(highScore, score).toString().padStart(6, "0")}
              </div>
            </div>
          </div>

          {/* Bottom HUD - Health */}
          <div className="absolute bottom-0 left-0 right-0 p-6">
            <div className="max-w-md mx-auto bg-black/60 backdrop-blur-md border border-cyan-500/50 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="text-cyan-400 text-xs font-mono tracking-wider">HULL INTEGRITY</div>
                <div className="text-white text-sm font-mono font-bold">{Math.max(0, Math.ceil(health))}%</div>
              </div>
              <div className="h-3 bg-slate-900 rounded-full overflow-hidden border border-cyan-900">
                <div
                  className="h-full transition-all duration-200 rounded-full"
                  style={{
                    width: `${Math.max(0, health)}%`,
                    background:
                      health > 60
                        ? "linear-gradient(90deg, #06b6d4, #22d3ee)"
                        : health > 30
                        ? "linear-gradient(90deg, #eab308, #facc15)"
                        : "linear-gradient(90deg, #dc2626, #ef4444)",
                    boxShadow: "0 0 10px currentColor",
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Menu */}
      {gameState === "menu" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="text-center space-y-8 px-6">
            <div className="space-y-2">
              <h1 className="text-7xl md:text-9xl font-black tracking-tighter bg-gradient-to-r from-cyan-400 via-blue-500 to-purple-600 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(34,211,238,0.5)]">
                STARBLAZE
              </h1>
              <p className="text-cyan-300 text-lg md:text-xl tracking-[0.3em] font-mono">
                — 3D SPACE COMBAT —
              </p>
            </div>

            <div className="max-w-md mx-auto bg-black/60 backdrop-blur-md border border-cyan-500/30 rounded-xl p-6 space-y-3 text-left">
              <h2 className="text-cyan-400 font-mono text-sm tracking-wider mb-2">CONTROLS</h2>
              <div className="grid grid-cols-2 gap-3 text-sm text-slate-300 font-mono">
                <div><kbd className="text-cyan-300">WASD</kbd> / Mouse</div>
                <div className="text-slate-400">Move ship</div>
                <div><kbd className="text-cyan-300">SPACE</kbd></div>
                <div className="text-slate-400">Fire lasers</div>
                <div><span className="text-green-400">●</span> Green box</div>
                <div className="text-slate-400">+30 health</div>
                <div><span className="text-yellow-400">●</span> Yellow box</div>
                <div className="text-slate-400">Rapid fire (8s)</div>
              </div>
            </div>

            <button
              onClick={startGame}
              className="px-12 py-4 text-2xl font-bold tracking-wider bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl shadow-[0_0_40px_rgba(34,211,238,0.6)] hover:shadow-[0_0_60px_rgba(34,211,238,0.9)] transition-all hover:scale-105 active:scale-95 border border-cyan-300/50"
            >
              ▶ LAUNCH
            </button>

            {highScore > 0 && (
              <p className="text-purple-400 font-mono text-sm">
                HIGH SCORE: {highScore.toString().padStart(6, "0")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Game Over */}
      {gameState === "gameover" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm">
          <div className="text-center space-y-6 px-6">
            <h1 className="text-6xl md:text-8xl font-black tracking-tight bg-gradient-to-r from-red-500 to-orange-500 bg-clip-text text-transparent drop-shadow-[0_0_30px_rgba(239,68,68,0.5)]">
              SHIP DESTROYED
            </h1>
            <div className="bg-black/60 backdrop-blur-md border border-red-500/50 rounded-xl p-6 space-y-2">
              <div className="text-slate-400 font-mono text-sm">FINAL SCORE</div>
              <div className="text-5xl font-bold text-white font-mono">
                {score.toString().padStart(6, "0")}
              </div>
              {score >= highScore && score > 0 && (
                <div className="text-yellow-400 font-mono text-sm animate-pulse">
                  ★ NEW HIGH SCORE ★
                </div>
              )}
            </div>
            <div className="flex gap-4 justify-center">
              <button
                onClick={startGame}
                className="px-8 py-3 text-xl font-bold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white rounded-xl shadow-[0_0_30px_rgba(34,211,238,0.5)] transition-all hover:scale-105"
              >
                ↻ RETRY
              </button>
              <button
                onClick={() => setGameState("menu")}
                className="px-8 py-3 text-xl font-bold bg-slate-800 hover:bg-slate-700 text-white rounded-xl border border-slate-600 transition-all hover:scale-105"
              >
                MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Compass, Eye, Lightbulb, RotateCw, Users } from 'lucide-react';
import { FACILITY_META, getClubSponsorBranding, getDefaultClubKits } from '../data/generator';
import { getClubMatchdayIncome, getStadiumAttendance } from '../engine/simulation';
import { Club, PublicSponsorBranding } from '../types/game';

interface Stadium3DViewProps {
  club: Club;
  onUpgradeRedirect: () => void;
}

type CameraPreset = 'BROADCAST' | 'AERIAL' | 'TRAINING' | 'TOUCHLINE';

function createPitchTexture(primaryHex: string, shortCode: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  // Mowed grass stripes
  const stripeCount = 12;
  const stripeW = canvas.width / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#1e7b45' : '#238a4e';
    ctx.fillRect(i * stripeW, 0, stripeW + 1, canvas.height);
  }

  // Border apron
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 5;
  const pad = 42;
  const pw = canvas.width - pad * 2;
  const ph = canvas.height - pad * 2;
  ctx.strokeRect(pad, pad, pw, ph);

  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(canvas.width / 2, pad);
  ctx.lineTo(canvas.width / 2, canvas.height - pad);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 74, 0, Math.PI * 2);
  ctx.stroke();

  // Center spot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 5, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes
  const boxW = 125;
  const boxH = 280;
  ctx.strokeRect(pad, (canvas.height - boxH) / 2, boxW, boxH);
  ctx.strokeRect(canvas.width - pad - boxW, (canvas.height - boxH) / 2, boxW, boxH);

  // Six-yard boxes
  const sixW = 46;
  const sixH = 132;
  ctx.strokeRect(pad, (canvas.height - sixH) / 2, sixW, sixH);
  ctx.strokeRect(canvas.width - pad - sixW, (canvas.height - sixH) / 2, sixW, sixH);

  // Illuminated club watermark on grass surround
  ctx.fillStyle = primaryHex;
  ctx.globalAlpha = 0.45;
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(shortCode, canvas.width / 2, 29);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createLedSponsorTexture(
  clubName: string,
  shortCode: string,
  primaryHex: string,
  branding: PublicSponsorBranding
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#070D14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Bright LED border rail
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, canvas.width, 8);
  ctx.fillRect(0, canvas.height - 8, canvas.width, 8);

  const items = [
    branding.stadium ? branding.stadium.toUpperCase() : clubName.toUpperCase(),
    branding.kit ? `${branding.kit.toUpperCase()} KITS` : `${shortCode} DYNASTY`,
    branding.sleeve ? branding.sleeve.toUpperCase() : 'PITCH DYNASTY',
  ];

  const slotW = canvas.width / items.length;
  items.forEach((label, idx) => {
    const cx = slotW * idx + slotW / 2;
    ctx.fillStyle = idx === 0 ? '#FBBF24' : idx === 1 ? '#34D399' : '#38BDF8';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.slice(0, 20), cx, canvas.height / 2 + 2);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const Stadium3DView: React.FC<Stadium3DViewProps> = ({ club, onUpgradeRedirect }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraControllerRef = useRef<{
    setPreset: (preset: CameraPreset) => void;
    setAutoRotate: (v: boolean) => void;
    setFloodlights: (on: boolean) => void;
  } | null>(null);

  const [preset, setPreset] = useState<CameraPreset>('BROADCAST');
  const [autoRotate, setAutoRotate] = useState(true);
  const [floodlights, setFloodlights] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  const attendanceInfo = getStadiumAttendance(club, false);
  const matchdayCash = getClubMatchdayIncome(club, true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglError('WebGL 3D context is unavailable in this browser environment.');
      return;
    }

    const gl = renderer.getContext();
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const gpuName = debugExt ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(gpuName);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101D2D');
    scene.fog = new THREE.FogExp2('#101D2D', 0.0062);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.5,
      250
    );
    camera.position.set(34, 24, 38);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 16;
    controls.maxDistance = 85;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 0.65;
    controls.target.set(0, 1.5, 0);

    // Bright twilight three-point + fill atmosphere lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.05);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.45);
    sunLight.position.set(28, 44, 22);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 110;
      const d = 42;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    rimLight.position.set(-30, 20, -24);
    scene.add(rimLight);

    // Ground campus apron
    const campusGeo = new THREE.PlaneGeometry(190, 190);
    const campusMat = new THREE.MeshStandardMaterial({
      color: 0x132234,
      roughness: 0.88,
      metalness: 0.08,
    });
    const campusMesh = new THREE.Mesh(campusGeo, campusMat);
    campusMesh.rotation.x = -Math.PI / 2;
    campusMesh.position.y = -0.05;
    campusMesh.receiveShadow = true;
    scene.add(campusMesh);

    const clubKit = (club.kits ?? getDefaultClubKits(club.primaryColor, club.secondaryColor)).home;
    const primaryColor = new THREE.Color(clubKit.primaryColor || club.primaryColor || '#10B981');
    const secondaryColor = new THREE.Color(clubKit.secondaryColor || club.secondaryColor || '#1E293B');
    const sponsorBrand = getClubSponsorBranding(club);

    // Main Stadium Group (grounded at y=0)
    const stadiumGroup = new THREE.Group();
    scene.add(stadiumGroup);

    const pitchTex = createPitchTexture(clubKit.primaryColor || '#10B981', club.shortCode || 'FC');
    const ledTex = createLedSponsorTexture(
      club.stadiumName,
      club.shortCode,
      clubKit.primaryColor || '#10B981',
      sponsorBrand
    );
    const ledMat = new THREE.MeshStandardMaterial({
      map: ledTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: ledTex,
      emissiveIntensity: 0.72,
      roughness: 0.3,
    });
    const pitchMat = new THREE.MeshStandardMaterial({
      map: pitchTex,
      roughness: 0.78,
      metalness: 0.02,
    });
    const pitchBase = new THREE.Mesh(new THREE.BoxGeometry(34, 0.22, 22), pitchMat);
    pitchBase.position.y = 0.11;
    pitchBase.receiveShadow = true;
    stadiumGroup.add(pitchBase);

    // Perimeter LED Sponsor Ad Boards around Touchlines & Goals
    const ledNorth = new THREE.Mesh(new THREE.BoxGeometry(31, 0.85, 0.22), ledMat);
    ledNorth.position.set(0, 0.52, -11.35);
    const ledSouth = new THREE.Mesh(new THREE.BoxGeometry(31, 0.85, 0.22), ledMat);
    ledSouth.position.set(0, 0.52, 11.35);
    const ledWest = new THREE.Mesh(new THREE.BoxGeometry(20, 0.85, 0.22), ledMat);
    ledWest.position.set(-17.35, 0.52, 0);
    ledWest.rotation.y = Math.PI / 2;
    const ledEast = new THREE.Mesh(new THREE.BoxGeometry(20, 0.85, 0.22), ledMat);
    ledEast.position.set(17.35, 0.52, 0);
    ledEast.rotation.y = -Math.PI / 2;
    stadiumGroup.add(ledNorth, ledSouth, ledWest, ledEast);

    // Corner flags in club primary color
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const flagClothMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });
    (
      [
        [-14.3, -8.3],
        [14.3, -8.3],
        [-14.3, 8.3],
        [14.3, 8.3],
      ] as [number, number][]
    ).forEach(([fx, fz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), flagPoleMat);
      pole.position.set(fx, 0.75, fz);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.04), flagClothMat);
      cloth.position.set(fx + 0.22, 1.15, fz);
      stadiumGroup.add(pole, cloth);
    });

    // Composite Goalposts (posts + crossbar + back frame)
    const goalMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.5 });
    const netMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.42,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const buildGoal = (xPos: number, dir: number) => {
      const g = new THREE.Group();
      const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8);
      const barGeo = new THREE.CylinderGeometry(0.08, 0.08, 4.2, 8);
      const leftPost = new THREE.Mesh(postGeo, goalMat);
      leftPost.position.set(0, 0.75, -2.1);
      const rightPost = new THREE.Mesh(postGeo, goalMat);
      rightPost.position.set(0, 0.75, 2.1);
      const crossbar = new THREE.Mesh(barGeo, goalMat);
      crossbar.rotation.x = Math.PI / 2;
      crossbar.position.set(0, 1.5, 0);
      const netBox = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.45, 4.1), netMat);
      netBox.position.set(dir * 0.52, 0.74, 0);
      g.add(leftPost, rightPost, crossbar, netBox);
      g.position.set(xPos, 0.22, 0);
      return g;
    };
    stadiumGroup.add(buildGoal(-14.3, -1), buildGoal(14.3, 1));

    // Composite Stands scaling with club.facilities.stadium (1..5) + visible 3D crowd blocks
    const stadLvl = club.facilities.stadium;
    const fillRatio = Math.max(0.35, Math.min(1, attendanceInfo.fillPct / 100));
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.68, metalness: 0.18 });
    const tierMat = new THREE.MeshStandardMaterial({ color: secondaryColor, roughness: 0.58, metalness: 0.12 });
    const crowdMatPrimary = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.16,
      roughness: 0.65,
    });
    const crowdMatLight = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.6,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: primaryColor,
      emissive: primaryColor,
      emissiveIntensity: 0.28,
      roughness: 0.4,
      metalness: 0.35,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.32, metalness: 0.52 });

    const buildStand = (length: number, width: number, posX: number, posZ: number, rotY: number) => {
      const stand = new THREE.Group();
      const tiers = Math.min(5, Math.max(1, stadLvl));
      for (let t = 0; t < tiers; t++) {
        const tierH = 1.05;
        const stepDepth = Math.max(1.2, width - t * 0.55);
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(length, tierH, stepDepth),
          t % 2 === 0 ? tierMat : concreteMat
        );
        step.position.set(0, tierH * 0.5 + t * tierH, t * 0.35);
        step.castShadow = !isSoftwareGl;
        step.receiveShadow = true;
        stand.add(step);

        // Visible 3D spectator silhouettes scaled by attendance fillRatio
        const fanCols = Math.floor((length * fillRatio) / 1.15);
        for (let f = 0; f < fanCols; f++) {
          const fx = -length * 0.46 + (f / Math.max(1, fanCols - 1)) * (length * 0.92);
          const fan = new THREE.Mesh(
            new THREE.BoxGeometry(0.48, 0.46, 0.38),
            (f + t) % 4 === 0 ? crowdMatLight : crowdMatPrimary
          );
          fan.position.set(fx, tierH + t * tierH + 0.22, t * 0.35 - 0.12);
          stand.add(fan);
        }
      }

      // Illuminated Sponsor LED Advertising Fascia
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(length, 0.6, 0.28), ledMat);
      fascia.position.set(0, 0.55, -width * 0.5 - 0.18);
      stand.add(fascia);

      // Roof Canopy unlocked from Level 2+
      if (stadLvl >= 2) {
        const roofY = tiers * 1.05 + 1.5;
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(length + 0.8, 0.3, width + 1.4), roofMat);
        canopy.position.set(0, roofY, 0.25);
        canopy.castShadow = !isSoftwareGl;
        stand.add(canopy);

        const roofRim = new THREE.Mesh(new THREE.BoxGeometry(length + 0.9, 0.18, 0.22), trimMat);
        roofRim.position.set(0, roofY - 0.12, -width * 0.5 - 0.45);
        stand.add(roofRim);

        const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, roofY, 8);
        [-length * 0.42, 0, length * 0.42].forEach((px) => {
          const pil = new THREE.Mesh(pillarGeo, concreteMat);
          pil.position.set(px, roofY * 0.5, width * 0.44);
          stand.add(pil);
        });
      }

      stand.position.set(posX, 0, posZ);
      stand.rotation.y = rotY;
      return stand;
    };

    stadiumGroup.add(
      buildStand(31, 4.6, 0, -13.9, Math.PI),
      buildStand(31, 4.6, 0, 13.9, 0),
      buildStand(20, 4.0, -19.6, 0, -Math.PI / 2),
      buildStand(20, 4.0, 19.6, 0, Math.PI / 2)
    );

    // 4 Corner Floodlight Towers + Volumetric Light Cones
    const mastMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.72 });
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0xfef08a),
      emissiveIntensity: floodlights ? 2.4 : 0.08,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: floodlights ? 0.075 : 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const floodSpotLights: THREE.PointLight[] = [];

    const corners: [number, number][] = [
      [-18.8, -13.4],
      [18.8, -13.4],
      [-18.8, 13.4],
      [18.8, 13.4],
    ];
    const mastHeight = 9.5 + stadLvl * 1.4;
    corners.forEach(([cx, cz]) => {
      const tower = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.85, 1.3), concreteMat);
      base.position.y = 0.42;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, mastHeight, 8), mastMat);
      mast.position.y = mastHeight * 0.5;
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.65), mastMat);
      head.position.y = mastHeight;
      head.lookAt(new THREE.Vector3(-cx, 0, -cz));
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 0.22), bulbMat);
      lamp.position.y = mastHeight;
      lamp.lookAt(new THREE.Vector3(-cx, 0, -cz));

      // Subtle volumetric floodlight beam cone directed toward pitch center
      const beamCone = new THREE.Mesh(new THREE.ConeGeometry(5.5, 14, 16, 1, true), beamMat);
      beamCone.position.set(-cx * 0.24, mastHeight - 5.2, -cz * 0.24);
      beamCone.lookAt(new THREE.Vector3(-cx * 0.6, 0, -cz * 0.6));
      beamCone.rotateX(Math.PI / 2);

      tower.add(base, mast, head, lamp, beamCone);
      tower.position.set(cx, 0, cz);
      stadiumGroup.add(tower);

      const pt = new THREE.PointLight(0xfffbeb, floodlights ? 24 : 0, 62, 1.35);
      pt.position.set(cx * 0.85, mastHeight - 0.5, cz * 0.85);
      scene.add(pt);
      floodSpotLights.push(pt);
    });

    // Adjacent Training Complex & Academy Wing (scales with facilities.training, academy, medical)
    const complexGroup = new THREE.Group();
    complexGroup.position.set(0, 0, -28);
    scene.add(complexGroup);

    const trainPitch = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.16, 13),
      new THREE.MeshStandardMaterial({ color: 0x1d7542, roughness: 0.82 })
    );
    trainPitch.position.set(-7, 0.08, 0);
    trainPitch.receiveShadow = true;
    complexGroup.add(trainPitch);

    // Academy & Sports Science Pavilion
    const pavilionFloors = Math.max(1, Math.round((club.facilities.academy + club.facilities.medical) / 2));
    const pavH = 2.4 + pavilionFloors * 0.95;
    const pavilion = new THREE.Mesh(
      new THREE.BoxGeometry(12.4, pavH, 7.6),
      new THREE.MeshStandardMaterial({ color: 0x263548, roughness: 0.48, metalness: 0.32 })
    );
    pavilion.position.set(12, pavH / 2, 0);
    pavilion.castShadow = !isSoftwareGl;
    const pavAccent = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.45, 7.8), trimMat);
    pavAccent.position.set(12, pavH + 0.1, 0);
    complexGroup.add(pavilion, pavAccent);

    // Fan Zone Plaza in front of East stand (scales with fanzone)
    const fanzoneCount = club.facilities.fanzone;
    for (let i = 0; i < fanzoneCount; i++) {
      const kiosk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.9), trimMat);
      kiosk.position.set(25.8, 0.75, -6 + i * 3);
      kiosk.castShadow = !isSoftwareGl;
      stadiumGroup.add(kiosk);
    }

    // Coalesced render loop
    let rafId = 0;
    let needsRender = true;
    const requestRender = () => {
      needsRender = true;
    };

    controls.addEventListener('change', requestRender);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    cameraControllerRef.current = {
      setPreset: (p: CameraPreset) => {
        if (p === 'BROADCAST') {
          camera.position.set(34, 24, 38);
          controls.target.set(0, 1.5, 0);
        } else if (p === 'AERIAL') {
          camera.position.set(0, 56, 22);
          controls.target.set(0, 0, -4);
        } else if (p === 'TRAINING') {
          camera.position.set(24, 16, -42);
          controls.target.set(2, 1.5, -28);
        } else if (p === 'TOUCHLINE') {
          camera.position.set(0, 5.5, 19);
          controls.target.set(0, 1.5, 0);
        }
        controls.update();
        requestRender();
      },
      setAutoRotate: (v: boolean) => {
        controls.autoRotate = v;
        requestRender();
      },
      setFloodlights: (on: boolean) => {
        bulbMat.emissiveIntensity = on ? 2.4 : 0.08;
        beamMat.opacity = on ? 0.075 : 0;
        floodSpotLights.forEach((pt) => {
          pt.intensity = on ? 24 : 0;
        });
        requestRender();
      },
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (controls.autoRotate || controls.enableDamping) {
        controls.update();
      }
      if (needsRender || isSoftwareGl) {
        renderer.render(scene, camera);
        needsRender = false;
      }
    };
    tick();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      pitchTex.dispose();
      ledTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [
    club.id,
    club.primaryColor,
    club.secondaryColor,
    club.shortCode,
    club.stadiumName,
    club.kits,
    club.sponsors,
    club.facilities.stadium,
    club.facilities.training,
    club.facilities.academy,
    club.facilities.medical,
    club.facilities.fanzone,
    attendanceInfo.fillPct,
  ]);

  const handlePresetClick = (p: CameraPreset) => {
    setPreset(p);
    cameraControllerRef.current?.setPreset(p);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Header Strip with High-Contrast Tier & Matchday Turnout Metrics */}
      <div className="rounded-xl bg-[#131D28] border border-white/15 p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-emerald-400 font-semibold">
            3D Club Complex · Live Stadium &amp; Academy Wing
          </p>
          <h3 className="font-display text-2xl font-bold text-white">
            {club.stadiumName} &amp; Academy Performance Wing
          </h3>
          <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
            Stadium Lvl {club.facilities.stadium}/5 ({FACILITY_META.stadium.levelEffect(club.facilities.stadium)}) · Training Lvl {club.facilities.training}/5 · Academy Lvl {club.facilities.academy}/5
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-2 rounded-lg bg-[#0B1117] border border-emerald-400/30 text-xs tabular-nums flex items-center gap-2">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-300">
              Turnout{' '}
              <strong className="font-mono text-white">
                {attendanceInfo.attendance.toLocaleString()}
              </strong>
              /{attendanceInfo.capacity.toLocaleString()} ({attendanceInfo.fillPct}%)
            </span>
          </div>

          <div className="px-3 py-2 rounded-lg bg-[#0B1117] border border-amber-400/30 text-xs tabular-nums">
            <span className="text-slate-300">Gate + Fan Zone: </span>
            <strong className="font-mono text-amber-300">
              +${(matchdayCash.tickets + matchdayCash.fanzone).toFixed(2)}M
            </strong>
          </div>

          <button
            type="button"
            onClick={onUpgradeRedirect}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            Upgrade Stadium in HQ →
          </button>
        </div>
      </div>

      {/* Isolated 3D WebGL Canvas + Collapsible Bottom Dock */}
      <div className="relative w-full h-[390px] sm:h-[520px] rounded-xl overflow-hidden border border-white/15 bg-[#101D2D]">
        {webglError ? (
          <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-slate-300">
            {webglError}
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-full" />
        )}

        {/* Top-left subtle interaction hint + Tier Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-2 pointer-events-none">
          <div className="px-3 py-1.5 rounded-lg bg-[#080D13]/90 border border-white/15 text-[11px] text-slate-200">
            Drag to orbit · Scroll to zoom
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[#080D13]/90 border border-emerald-400/35 text-[11px] font-mono font-bold text-emerald-300">
            Tier {club.facilities.stadium}/5 · +{attendanceInfo.homeEdgeBonus} Home Edge
          </div>
        </div>

        {/* Collapsible Bottom Camera & Lighting Dock (no backdrop-filter over WebGL) */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-2xl rounded-xl bg-[#0B1117]/95 border border-white/20 p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-emerald-400" />
              <span>3D Stadium View Controls</span>
            </span>
            <button
              type="button"
              onClick={() => setDockOpen((v) => !v)}
              className="text-xs text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <span>{dockOpen ? 'Collapse' : 'Controls'}</span>
              {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>

          {dockOpen && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'BROADCAST', label: 'Broadcast Bowl' },
                    { id: 'AERIAL', label: 'Aerial' },
                    { id: 'TRAINING', label: 'Academy Wing' },
                    { id: 'TOUCHLINE', label: 'Touchline' },
                  ] as { id: CameraPreset; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePresetClick(item.id)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      preset === item.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#16222F] text-slate-200 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3 h-3" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoRotate;
                    setAutoRotate(next);
                    cameraControllerRef.current?.setAutoRotate(next);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    autoRotate
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/50'
                      : 'bg-[#16222F] text-slate-300'
                  }`}
                >
                  <RotateCw className="w-3 h-3" />
                  <span>Orbit</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !floodlights;
                    setFloodlights(next);
                    cameraControllerRef.current?.setFloodlights(next);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    floodlights
                      ? 'bg-amber-400/25 text-amber-200 border border-amber-400/50'
                      : 'bg-[#16222F] text-slate-300'
                  }`}
                >
                  <Lightbulb className="w-3 h-3" />
                  <span>Floodlights</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

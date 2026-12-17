import * as THREE from 'three';

const vertex = `varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

/** Transparent mobile post stack: depth-contact AO, highlight bloom, restrained DOF.
 * This is a WebGL renderer, not Unreal Engine / Lumen / Nanite.
 */
export class CinematicPipeline {
  constructor(renderer) {
    this.renderer = renderer;
    const targetType = renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.base = new THREE.WebGLRenderTarget(1, 1, { type: targetType, samples: 4 });
    this.base.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);
    this.blurA = new THREE.WebGLRenderTarget(1, 1, { type: targetType, depthBuffer: false });
    this.blurB = this.blurA.clone();
    this.quadScene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quadScene.add(this.quad);
    this.extract = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: vertex,
      uniforms: { source: { value: this.base.texture } },
      fragmentShader: `varying vec2 vUv;uniform sampler2D source;
      void main(){vec4 c=texture2D(source,vUv);float l=max(c.r,max(c.g,c.b));
      gl_FragColor=vec4(c.rgb*smoothstep(.92,1.7,l)*c.a,1.);}`,
    });
    this.blur = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: vertex,
      uniforms: { source: { value: null }, direction: { value: new THREE.Vector2() } },
      fragmentShader: `varying vec2 vUv;uniform sampler2D source;uniform vec2 direction;
      void main(){vec3 c=texture2D(source,vUv).rgb*.227027;
      c+=texture2D(source,vUv+direction*1.384615).rgb*.316216;
      c+=texture2D(source,vUv-direction*1.384615).rgb*.316216;
      c+=texture2D(source,vUv+direction*3.230769).rgb*.070270;
      c+=texture2D(source,vUv-direction*3.230769).rgb*.070270;
      gl_FragColor=vec4(c,1.);}`,
    });
    this.composite = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: vertex,
      uniforms: {
        source: { value: this.base.texture }, bloom: { value: this.blurA.texture },
        depthMap: { value: this.base.depthTexture }, texel: { value: new THREE.Vector2() },
        showcase: { value: 0 },
      },
      fragmentShader: `varying vec2 vUv;uniform sampler2D source,bloom,depthMap;uniform vec2 texel;uniform float showcase;
      void main(){
        vec4 base=texture2D(source,vUv);float d=texture2D(depthMap,vUv).r;
        float occ=0.;
        for(int i=0;i<8;i++){
          float a=float(i)*.785398;vec2 off=vec2(cos(a),sin(a))*texel*3.;
          float neighbor=texture2D(depthMap,vUv+off).r;float delta=d-neighbor;
          occ+=smoothstep(.0003,.0015,delta)*(1.-smoothstep(.006,.018,delta));
        }
        base.rgb*=1.-min(.19,occ*.034);
        // Only background models in the character gallery receive a 1px soft focus.
        float soft=showcase*smoothstep(.365,.395,d)*base.a;
        vec4 blurred=(texture2D(source,vUv+vec2(texel.x,0.))+texture2D(source,vUv-vec2(texel.x,0.))+
          texture2D(source,vUv+vec2(0.,texel.y))+texture2D(source,vUv-vec2(0.,texel.y)))*.25;
        base=mix(base,blurred,soft*.45);
        vec3 glow=texture2D(bloom,vUv).rgb*.24;
        float glowAlpha=clamp(max(glow.r,max(glow.g,glow.b))*.35,0.,.32);
        float alpha=max(base.a,glowAlpha);
        vec3 color=(base.rgb*base.a+glow)/max(alpha,.001);
        gl_FragColor=vec4(color,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=gl_FragColor.a;
      }`,
    });
  }

  resize(width, height) {
    const pixelRatio = this.renderer.getPixelRatio();
    const w = Math.round(width * pixelRatio), h = Math.round(height * pixelRatio);
    this.base.setSize(w, h);
    this.blurA.setSize(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)));
    this.blurB.setSize(this.blurA.width, this.blurA.height);
    this.composite.uniforms.texel.value.set(1 / w, 1 / h);
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.camera);
  }

  render(scene, camera, home = false) {
    this.renderer.setRenderTarget(this.base);
    this.renderer.render(scene, camera);
    this.pass(this.extract, this.blurA);
    this.blur.uniforms.source.value = this.blurA.texture;
    this.blur.uniforms.direction.value.set(1 / this.blurA.width, 0);
    this.pass(this.blur, this.blurB);
    this.blur.uniforms.source.value = this.blurB.texture;
    this.blur.uniforms.direction.value.set(0, 1 / this.blurB.height);
    this.pass(this.blur, this.blurA);
    this.composite.uniforms.showcase.value = home ? 1 : 0;
    this.pass(this.composite, null);
  }
}

export function fableMaterial(original) {
  const kind = original.name.replace('fable_', '');
  const material = new THREE.MeshPhysicalMaterial({
    vertexColors: true, color: 0xffffff,
    roughness: { skin: .55, eye: .17, gold: .30, fur: .83, cloth: .88, land: .95, water: .3 }[kind] ?? .7,
    metalness: kind === 'gold' ? .58 : 0,
    sheen: ['fur', 'cloth'].includes(kind) ? .6 : kind === 'skin' ? .16 : 0,
    sheenColor: new THREE.Color('#f4d3c0'), sheenRoughness: .85,
    clearcoat: kind === 'eye' ? .9 : kind === 'water' ? .5 : kind === 'skin' ? .08 : 0,
    clearcoatRoughness: .12, envMapIntensity: kind === 'gold' ? .65 : .3,
  });
  if (['skin', 'fur', 'cloth', 'wood', 'stone'].includes(kind)) {
    const strength = kind === 'skin' ? .025 : .075;
    material.onBeforeCompile = shader => {
      shader.vertexShader = 'varying vec3 vSurfacePoint;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfacePoint=position;');
      shader.fragmentShader = 'varying vec3 vSurfacePoint;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float weave=sin(vSurfacePoint.x*960.)*sin(vSurfacePoint.y*1040.);
        float grain=fract(sin(dot(floor(vSurfacePoint*1200.),vec3(12.9898,78.233,37.719)))*43758.5453);
        diffuseColor.rgb*=1.+(weave*.4+grain-.5)*${strength.toFixed(3)};`);
    };
    material.customProgramCacheKey = () => `fable-surface-${kind}`;
  }
  return material;
}

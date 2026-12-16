"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[942],{273:(e,t,r)=>{r.d(t,{A:()=>a});var n=r(3366);let i={name:"maximize-2",size:24,node:[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"m21 3-7 7",key:"1l2asr"}],["path",{d:"m3 21 7-7",key:"tjx5ai"}],["path",{d:"M9 21H3v-6",key:"wtvkvv"}]]};i.node;let a=(0,n.A)(i)},738:(e,t,r)=>{r.d(t,{N:()=>l});var n=r(8945),i=r(6595),a=r(2115),o=r(641);let l=a.forwardRef(({makeDefault:e,camera:t,regress:r,domElement:l,enableDamping:s=!0,keyEvents:u=!1,onChange:c,onStart:h,onEnd:d,...m},f)=>{let v=(0,i.D)(e=>e.invalidate),p=(0,i.D)(e=>e.camera),x=(0,i.D)(e=>e.gl),g=(0,i.D)(e=>e.events),y=(0,i.D)(e=>e.setEvents),_=(0,i.D)(e=>e.set),M=(0,i.D)(e=>e.get),w=(0,i.D)(e=>e.performance),S=t||p,D=l||g.connected||x.domElement,T=a.useMemo(()=>new o.N(S),[S]);return(0,i.F)(()=>{T.enabled&&T.update()},-1),a.useEffect(()=>(u&&T.connect(!0===u?D:u),T.connect(D),()=>void T.dispose()),[u,D,r,T,v]),a.useEffect(()=>{let e=e=>{v(),r&&w.regress(),c&&c(e)},t=e=>{h&&h(e)},n=e=>{d&&d(e)};return T.addEventListener("change",e),T.addEventListener("start",t),T.addEventListener("end",n),()=>{T.removeEventListener("start",t),T.removeEventListener("end",n),T.removeEventListener("change",e)}},[c,h,d,T,v,y]),a.useEffect(()=>{if(e){let e=M().controls;return _({controls:T}),()=>_({controls:e})}},[e,T]),a.createElement("primitive",(0,n.A)({ref:f,object:T,enableDamping:s},m))})},2697:(e,t,r)=>{r.d(t,{d:()=>h});var n=r(8945),i=r(2115),a=r(5339),o=r(6595),l=r(8587);class s extends a.BKk{constructor(e=new a.I9Y){super({uniforms:{inputBuffer:new a.nc$(null),depthBuffer:new a.nc$(null),resolution:new a.nc$(new a.I9Y),texelSize:new a.nc$(new a.I9Y),halfTexelSize:new a.nc$(new a.I9Y),kernel:new a.nc$(0),scale:new a.nc$(1),cameraNear:new a.nc$(0),cameraFar:new a.nc$(1),minDepthThreshold:new a.nc$(0),maxDepthThreshold:new a.nc$(1),depthScale:new a.nc$(0),depthToBlurRatioBias:new a.nc$(.25)},fragmentShader:`#include <common>
        #include <dithering_pars_fragment>      
        uniform sampler2D inputBuffer;
        uniform sampler2D depthBuffer;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform float minDepthThreshold;
        uniform float maxDepthThreshold;
        uniform float depthScale;
        uniform float depthToBlurRatioBias;
        varying vec2 vUv;
        varying vec2 vUv0;
        varying vec2 vUv1;
        varying vec2 vUv2;
        varying vec2 vUv3;

        void main() {
          float depthFactor = 0.0;
          
          #ifdef USE_DEPTH
            vec4 depth = texture2D(depthBuffer, vUv);
            depthFactor = smoothstep(minDepthThreshold, maxDepthThreshold, 1.0-(depth.r * depth.a));
            depthFactor *= depthScale;
            depthFactor = max(0.0, min(1.0, depthFactor + 0.25));
          #endif
          
          vec4 sum = texture2D(inputBuffer, mix(vUv0, vUv, depthFactor));
          sum += texture2D(inputBuffer, mix(vUv1, vUv, depthFactor));
          sum += texture2D(inputBuffer, mix(vUv2, vUv, depthFactor));
          sum += texture2D(inputBuffer, mix(vUv3, vUv, depthFactor));
          gl_FragColor = sum * 0.25 ;

          #include <dithering_fragment>
          #include <tonemapping_fragment>
          #include <${l.r>=154?"colorspace_fragment":"encodings_fragment"}>
        }`,vertexShader:`uniform vec2 texelSize;
        uniform vec2 halfTexelSize;
        uniform float kernel;
        uniform float scale;
        varying vec2 vUv;
        varying vec2 vUv0;
        varying vec2 vUv1;
        varying vec2 vUv2;
        varying vec2 vUv3;

        void main() {
          vec2 uv = position.xy * 0.5 + 0.5;
          vUv = uv;

          vec2 dUv = (texelSize * vec2(kernel) + halfTexelSize) * scale;
          vUv0 = vec2(uv.x - dUv.x, uv.y + dUv.y);
          vUv1 = vec2(uv.x + dUv.x, uv.y + dUv.y);
          vUv2 = vec2(uv.x + dUv.x, uv.y - dUv.y);
          vUv3 = vec2(uv.x - dUv.x, uv.y - dUv.y);

          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,blending:a.XIg,depthWrite:!1,depthTest:!1}),this.toneMapped=!1,this.setTexelSize(e.x,e.y),this.kernel=new Float32Array([0,1,2,2,3])}setTexelSize(e,t){this.uniforms.texelSize.value.set(e,t),this.uniforms.halfTexelSize.value.set(e,t).multiplyScalar(.5)}setResolution(e){this.uniforms.resolution.value.copy(e)}}class u{constructor({gl:e,resolution:t,width:r=500,height:n=500,minDepthThreshold:i=0,maxDepthThreshold:o=1,depthScale:l=0,depthToBlurRatioBias:u=.25}){this.renderToScreen=!1,this.renderTargetA=new a.nWS(t,t,{minFilter:a.k6q,magFilter:a.k6q,stencilBuffer:!1,depthBuffer:!1,type:a.ix0}),this.renderTargetB=this.renderTargetA.clone(),this.convolutionMaterial=new s,this.convolutionMaterial.setTexelSize(1/r,1/n),this.convolutionMaterial.setResolution(new a.I9Y(r,n)),this.scene=new a.Z58,this.camera=new a.i7d,this.convolutionMaterial.uniforms.minDepthThreshold.value=i,this.convolutionMaterial.uniforms.maxDepthThreshold.value=o,this.convolutionMaterial.uniforms.depthScale.value=l,this.convolutionMaterial.uniforms.depthToBlurRatioBias.value=u,this.convolutionMaterial.defines.USE_DEPTH=l>0;let c=new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),h=new Float32Array([0,0,2,0,0,2]),d=new a.LoY;d.setAttribute("position",new a.THS(c,3)),d.setAttribute("uv",new a.THS(h,2)),this.screen=new a.eaF(d,this.convolutionMaterial),this.screen.frustumCulled=!1,this.scene.add(this.screen)}render(e,t,r){let n,i,a,o=this.scene,l=this.camera,s=this.renderTargetA,u=this.renderTargetB,c=this.convolutionMaterial,h=c.uniforms;h.depthBuffer.value=t.depthTexture;let d=c.kernel,m=t;for(i=0,a=d.length-1;i<a;++i)n=(1&i)==0?s:u,h.kernel.value=d[i],h.inputBuffer.value=m.texture,e.setRenderTarget(n),e.render(o,l),m=n;h.kernel.value=d[i],h.inputBuffer.value=m.texture,e.setRenderTarget(this.renderToScreen?null:r),e.render(o,l)}}class c extends a._4j{constructor(e={}){super(e),this._tDepth={value:null},this._distortionMap={value:null},this._tDiffuse={value:null},this._tDiffuseBlur={value:null},this._textureMatrix={value:null},this._hasBlur={value:!1},this._mirror={value:0},this._mixBlur={value:0},this._blurStrength={value:.5},this._minDepthThreshold={value:.9},this._maxDepthThreshold={value:1},this._depthScale={value:0},this._depthToBlurRatioBias={value:.25},this._distortion={value:1},this._mixContrast={value:1},this.setValues(e)}onBeforeCompile(e){var t;null!=(t=e.defines)&&t.USE_UV||(e.defines.USE_UV=""),e.uniforms.hasBlur=this._hasBlur,e.uniforms.tDiffuse=this._tDiffuse,e.uniforms.tDepth=this._tDepth,e.uniforms.distortionMap=this._distortionMap,e.uniforms.tDiffuseBlur=this._tDiffuseBlur,e.uniforms.textureMatrix=this._textureMatrix,e.uniforms.mirror=this._mirror,e.uniforms.mixBlur=this._mixBlur,e.uniforms.mixStrength=this._blurStrength,e.uniforms.minDepthThreshold=this._minDepthThreshold,e.uniforms.maxDepthThreshold=this._maxDepthThreshold,e.uniforms.depthScale=this._depthScale,e.uniforms.depthToBlurRatioBias=this._depthToBlurRatioBias,e.uniforms.distortion=this._distortion,e.uniforms.mixContrast=this._mixContrast,e.vertexShader=`
        uniform mat4 textureMatrix;
        varying vec4 my_vUv;
      ${e.vertexShader}`,e.vertexShader=e.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
        my_vUv = textureMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );`),e.fragmentShader=`
        uniform sampler2D tDiffuse;
        uniform sampler2D tDiffuseBlur;
        uniform sampler2D tDepth;
        uniform sampler2D distortionMap;
        uniform float distortion;
        uniform float cameraNear;
			  uniform float cameraFar;
        uniform bool hasBlur;
        uniform float mixBlur;
        uniform float mirror;
        uniform float mixStrength;
        uniform float minDepthThreshold;
        uniform float maxDepthThreshold;
        uniform float mixContrast;
        uniform float depthScale;
        uniform float depthToBlurRatioBias;
        varying vec4 my_vUv;
        ${e.fragmentShader}`,e.fragmentShader=e.fragmentShader.replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>

      float distortionFactor = 0.0;
      #ifdef USE_DISTORTION
        distortionFactor = texture2D(distortionMap, vUv).r * distortion;
      #endif

      vec4 new_vUv = my_vUv;
      new_vUv.x += distortionFactor;
      new_vUv.y += distortionFactor;

      vec4 base = texture2DProj(tDiffuse, new_vUv);
      vec4 blur = texture2DProj(tDiffuseBlur, new_vUv);

      vec4 merge = base;

      #ifdef USE_NORMALMAP
        vec2 normal_uv = vec2(0.0);
        vec4 normalColor = texture2D(normalMap, vUv * normalScale);
        vec3 my_normal = normalize( vec3( normalColor.r * 2.0 - 1.0, normalColor.b,  normalColor.g * 2.0 - 1.0 ) );
        vec3 coord = new_vUv.xyz / new_vUv.w;
        normal_uv = coord.xy + coord.z * my_normal.xz * 0.05;
        vec4 base_normal = texture2D(tDiffuse, normal_uv);
        vec4 blur_normal = texture2D(tDiffuseBlur, normal_uv);
        merge = base_normal;
        blur = blur_normal;
      #endif

      float depthFactor = 0.0001;
      float blurFactor = 0.0;

      #ifdef USE_DEPTH
        vec4 depth = texture2DProj(tDepth, new_vUv);
        depthFactor = smoothstep(minDepthThreshold, maxDepthThreshold, 1.0-(depth.r * depth.a));
        depthFactor *= depthScale;
        depthFactor = max(0.0001, min(1.0, depthFactor));

        #ifdef USE_BLUR
          blur = blur * min(1.0, depthFactor + depthToBlurRatioBias);
          merge = merge * min(1.0, depthFactor + 0.5);
        #else
          merge = merge * depthFactor;
        #endif

      #endif

      float reflectorRoughnessFactor = roughness;
      #ifdef USE_ROUGHNESSMAP
        vec4 reflectorTexelRoughness = texture2D( roughnessMap, vUv );
        reflectorRoughnessFactor *= reflectorTexelRoughness.g;
      #endif

      #ifdef USE_BLUR
        blurFactor = min(1.0, mixBlur * reflectorRoughnessFactor);
        merge = mix(merge, blur, blurFactor);
      #endif

      vec4 newMerge = vec4(0.0, 0.0, 0.0, 1.0);
      newMerge.r = (merge.r - 0.5) * mixContrast + 0.5;
      newMerge.g = (merge.g - 0.5) * mixContrast + 0.5;
      newMerge.b = (merge.b - 0.5) * mixContrast + 0.5;

      diffuseColor.rgb = diffuseColor.rgb * ((1.0 - min(1.0, mirror)) + newMerge.rgb * mixStrength);
      `)}get tDiffuse(){return this._tDiffuse.value}set tDiffuse(e){this._tDiffuse.value=e}get tDepth(){return this._tDepth.value}set tDepth(e){this._tDepth.value=e}get distortionMap(){return this._distortionMap.value}set distortionMap(e){this._distortionMap.value=e}get tDiffuseBlur(){return this._tDiffuseBlur.value}set tDiffuseBlur(e){this._tDiffuseBlur.value=e}get textureMatrix(){return this._textureMatrix.value}set textureMatrix(e){this._textureMatrix.value=e}get hasBlur(){return this._hasBlur.value}set hasBlur(e){this._hasBlur.value=e}get mirror(){return this._mirror.value}set mirror(e){this._mirror.value=e}get mixBlur(){return this._mixBlur.value}set mixBlur(e){this._mixBlur.value=e}get mixStrength(){return this._blurStrength.value}set mixStrength(e){this._blurStrength.value=e}get minDepthThreshold(){return this._minDepthThreshold.value}set minDepthThreshold(e){this._minDepthThreshold.value=e}get maxDepthThreshold(){return this._maxDepthThreshold.value}set maxDepthThreshold(e){this._maxDepthThreshold.value=e}get depthScale(){return this._depthScale.value}set depthScale(e){this._depthScale.value=e}get depthToBlurRatioBias(){return this._depthToBlurRatioBias.value}set depthToBlurRatioBias(e){this._depthToBlurRatioBias.value=e}get distortion(){return this._distortion.value}set distortion(e){this._distortion.value=e}get mixContrast(){return this._mixContrast.value}set mixContrast(e){this._mixContrast.value=e}}let h=i.forwardRef(({mixBlur:e=0,mixStrength:t=1,resolution:r=256,blur:l=[0,0],minDepthThreshold:s=.9,maxDepthThreshold:h=1,depthScale:d=0,depthToBlurRatioBias:m=.25,mirror:f=0,distortion:v=1,mixContrast:p=1,distortionMap:x,reflectorOffset:g=0,...y},_)=>{(0,o.e)({MeshReflectorMaterialImpl:c});let M=(0,o.D)(({gl:e})=>e),w=(0,o.D)(({camera:e})=>e),S=(0,o.D)(({scene:e})=>e),D=(l=Array.isArray(l)?l:[l,l])[0]+l[1]>0,T=l[0],b=l[1],B=i.useRef(null);i.useImperativeHandle(_,()=>B.current,[]);let[U]=i.useState(()=>new a.Zcv),[E]=i.useState(()=>new a.Pq0),[F]=i.useState(()=>new a.Pq0),[P]=i.useState(()=>new a.Pq0),[k]=i.useState(()=>new a.kn4),[R]=i.useState(()=>new a.Pq0(0,0,-1)),[A]=i.useState(()=>new a.IUQ),[z]=i.useState(()=>new a.Pq0),[$]=i.useState(()=>new a.Pq0),[W]=i.useState(()=>new a.IUQ),[C]=i.useState(()=>new a.kn4),[I]=i.useState(()=>new a.ubm),j=i.useCallback(()=>{var e;let t=B.current.parent||(null==(e=B.current)||null==(e=e.__r3f.parent)?void 0:e.object);if(!t||(F.setFromMatrixPosition(t.matrixWorld),P.setFromMatrixPosition(w.matrixWorld),k.extractRotation(t.matrixWorld),E.set(0,0,1),E.applyMatrix4(k),F.addScaledVector(E,g),z.subVectors(F,P),z.dot(E)>0))return;z.reflect(E).negate(),z.add(F),k.extractRotation(w.matrixWorld),R.set(0,0,-1),R.applyMatrix4(k),R.add(P),$.subVectors(F,R),$.reflect(E).negate(),$.add(F),I.position.copy(z),I.up.set(0,1,0),I.up.applyMatrix4(k),I.up.reflect(E),I.lookAt($),I.far=w.far,I.updateMatrixWorld(),I.projectionMatrix.copy(w.projectionMatrix),C.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),C.multiply(I.projectionMatrix),C.multiply(I.matrixWorldInverse),C.multiply(t.matrixWorld),U.setFromNormalAndCoplanarPoint(E,F),U.applyMatrix4(I.matrixWorldInverse),A.set(U.normal.x,U.normal.y,U.normal.z,U.constant);let r=I.projectionMatrix;W.x=(Math.sign(A.x)+r.elements[8])/r.elements[0],W.y=(Math.sign(A.y)+r.elements[9])/r.elements[5],W.z=-1,W.w=(1+r.elements[10])/r.elements[14],A.multiplyScalar(2/A.dot(W)),r.elements[2]=A.x,r.elements[6]=A.y,r.elements[10]=A.z+1,r.elements[14]=A.w},[w,g]),[q,N,L,H]=i.useMemo(()=>{let n={minFilter:a.k6q,magFilter:a.k6q,type:a.ix0},i=new a.nWS(r,r,n);i.depthBuffer=!0,i.depthTexture=new a.VCu(r,r),i.depthTexture.format=a.zdS,i.depthTexture.type=a.cHt;let o=new a.nWS(r,r,n),l=new u({gl:M,resolution:r,width:T,height:b,minDepthThreshold:s,maxDepthThreshold:h,depthScale:d,depthToBlurRatioBias:m}),c={mirror:f,textureMatrix:C,mixBlur:e,tDiffuse:i.texture,tDepth:i.depthTexture,tDiffuseBlur:o.texture,hasBlur:D,mixStrength:t,minDepthThreshold:s,maxDepthThreshold:h,depthScale:d,depthToBlurRatioBias:m,distortion:v,distortionMap:x,mixContrast:p,"defines-USE_BLUR":D?"":void 0,"defines-USE_DEPTH":d>0?"":void 0,"defines-USE_DISTORTION":x?"":void 0};return[i,o,l,c]},[M,T,b,C,r,f,D,e,t,s,h,d,m,v,x,p]);return(0,o.F)(()=>{var e;let t=B.current.parent||(null==(e=B.current)||null==(e=e.__r3f.parent)?void 0:e.object);if(!t)return;t.visible=!1;let r=M.xr.enabled,n=M.shadowMap.autoUpdate;j(),M.xr.enabled=!1,M.shadowMap.autoUpdate=!1,M.setRenderTarget(q),M.state.buffers.depth.setMask(!0),M.autoClear||M.clear(),M.render(S,I),D&&L.render(M,q,N),M.xr.enabled=r,M.shadowMap.autoUpdate=n,t.visible=!0,M.setRenderTarget(null)}),i.createElement("meshReflectorMaterialImpl",(0,n.A)({attach:"material",key:"key"+H["defines-USE_BLUR"]+H["defines-USE_DEPTH"]+H["defines-USE_DISTORTION"],ref:B},H,y))})},3646:(e,t,r)=>{let n,i;r.d(t,{E:()=>y});var a=r(8945),o=r(2115),l=r(2669),s=r(5339),u=r(6595);let c=new s.Pq0,h=new s.Pq0,d=new s.Pq0,m=new s.I9Y;function f(e,t,r){let n=c.setFromMatrixPosition(e.matrixWorld);n.project(t);let i=r.width/2,a=r.height/2;return[n.x*i+i,-(n.y*a)+a]}let v=e=>1e-10>Math.abs(e)?0:e;function p(e,t,r=""){let n="matrix3d(";for(let r=0;16!==r;r++)n+=v(t[r]*e.elements[r])+(15!==r?",":")");return r+n}let x=(n=[1,-1,1,1,1,-1,1,1,1,-1,1,1,1,-1,1,1],e=>p(e,n)),g=(i=e=>[1/e,1/e,1/e,1,-1/e,-1/e,-1/e,-1,1/e,1/e,1/e,1,1,1,1,1],(e,t)=>p(e,i(t),"translate(-50%,-50%)")),y=o.forwardRef(({children:e,eps:t=.001,style:r,className:n,prepend:i,center:p,fullscreen:y,portal:_,distanceFactor:M,sprite:w=!1,transform:S=!1,occlude:D,onOcclude:T,castShadow:b,receiveShadow:B,material:U,geometry:E,zIndexRange:F=[0x1000037,0],calculatePosition:P=f,as:k="div",wrapperClass:R,pointerEvents:A="auto",...z},$)=>{let{gl:W,camera:C,scene:I,size:j,raycaster:q,events:N,viewport:L}=(0,u.D)(),[H]=o.useState(()=>document.createElement(k)),O=o.useRef(null),V=o.useRef(null),Y=o.useRef(0),Z=o.useRef([0,0]),G=o.useRef(null),Q=o.useRef(null),K=(null==_?void 0:_.current)||N.connected||W.domElement.parentNode,X=o.useRef(null),J=o.useRef(!1),ee=o.useMemo(()=>D&&"blending"!==D||Array.isArray(D)&&D.length&&function(e){return e&&"object"==typeof e&&"current"in e}(D[0]),[D]);o.useLayoutEffect(()=>{let e=W.domElement;D&&"blending"===D?(e.style.zIndex=`${Math.floor(F[0]/2)}`,e.style.position="absolute",e.style.pointerEvents="none"):(e.style.zIndex=null,e.style.position=null,e.style.pointerEvents=null)},[D]),o.useLayoutEffect(()=>{if(V.current){let e=O.current=l.createRoot(H);if(I.updateMatrixWorld(),S)H.style.cssText="position:absolute;top:0;left:0;pointer-events:none;overflow:hidden;";else{let e=P(V.current,C,j);H.style.cssText=`position:absolute;top:0;left:0;transform:translate3d(${e[0]}px,${e[1]}px,0);transform-origin:0 0;`}return K&&(i?K.prepend(H):K.appendChild(H)),()=>{K&&K.removeChild(H),e.unmount()}}},[K,S]),o.useLayoutEffect(()=>{R&&(H.className=R)},[R]);let et=o.useMemo(()=>S?{position:"absolute",top:0,left:0,width:j.width,height:j.height,transformStyle:"preserve-3d",pointerEvents:"none"}:{position:"absolute",transform:p?"translate3d(-50%,-50%,0)":"none",...y&&{top:-j.height/2,left:-j.width/2,width:j.width,height:j.height},...r},[r,p,y,j,S]),er=o.useMemo(()=>({position:"absolute",pointerEvents:A}),[A]);o.useLayoutEffect(()=>{var t,i;J.current=!1,S?null==(t=O.current)||t.render(o.createElement("div",{ref:G,style:et},o.createElement("div",{ref:Q,style:er},o.createElement("div",{ref:$,className:n,style:r,children:e})))):null==(i=O.current)||i.render(o.createElement("div",{ref:$,style:et,className:n,children:e}))});let en=o.useRef(!0);(0,u.F)(e=>{if(V.current){C.updateMatrixWorld(),V.current.updateWorldMatrix(!0,!1);let e=S?Z.current:P(V.current,C,j);if(S||Math.abs(Y.current-C.zoom)>t||Math.abs(Z.current[0]-e[0])>t||Math.abs(Z.current[1]-e[1])>t){let t=function(e,t){let r=c.setFromMatrixPosition(e.matrixWorld),n=h.setFromMatrixPosition(t.matrixWorld),i=r.sub(n),a=t.getWorldDirection(d);return i.angleTo(a)>Math.PI/2}(V.current,C),r=!1;ee&&(Array.isArray(D)?r=D.map(e=>e.current):"blending"!==D&&(r=[I]));let n=en.current;r?en.current=function(e,t,r,n){let i=c.setFromMatrixPosition(e.matrixWorld),a=i.clone();a.project(t),m.set(a.x,a.y),r.setFromCamera(m,t);let o=r.intersectObjects(n,!0);if(o.length){let e=o[0].distance;return i.distanceTo(r.ray.origin)<e}return!0}(V.current,C,q,r)&&!t:en.current=!t,n!==en.current&&(T?T(!en.current):H.style.display=en.current?"block":"none");let i=Math.floor(F[0]/2),a=D?ee?[F[0],i]:[i-1,0]:F;if(H.style.zIndex=`${function(e,t,r){if(t instanceof s.ubm||t instanceof s.qUd){let n=c.setFromMatrixPosition(e.matrixWorld),i=h.setFromMatrixPosition(t.matrixWorld),a=n.distanceTo(i),o=(r[1]-r[0])/(t.far-t.near),l=r[1]-o*t.far;return Math.round(o*a+l)}}(V.current,C,a)}`,S){let[e,t]=[j.width/2,j.height/2],r=C.projectionMatrix.elements[5]*t,{isOrthographicCamera:n,top:i,left:a,bottom:o,right:l}=C,s=x(C.matrixWorldInverse),u=n?`scale(${r})translate(${v(-(l+a)/2)}px,${v((i+o)/2)}px)`:`translateZ(${r}px)`,c=V.current.matrixWorld;w&&((c=C.matrixWorldInverse.clone().transpose().copyPosition(c).scale(V.current.scale)).elements[3]=c.elements[7]=c.elements[11]=0,c.elements[15]=1),H.style.width=j.width+"px",H.style.height=j.height+"px",H.style.perspective=n?"":`${r}px`,G.current&&Q.current&&(G.current.style.transform=`${u}${s}translate(${e}px,${t}px)`,Q.current.style.transform=g(c,1/((M||10)/400)))}else{let t=void 0===M?1:function(e,t){if(t instanceof s.qUd)return t.zoom;if(!(t instanceof s.ubm))return 1;{let r=c.setFromMatrixPosition(e.matrixWorld),n=h.setFromMatrixPosition(t.matrixWorld);return 1/(2*Math.tan(t.fov*Math.PI/180/2)*r.distanceTo(n))}}(V.current,C)*M;H.style.transform=`translate3d(${e[0]}px,${e[1]}px,0) scale(${t})`}Z.current=e,Y.current=C.zoom}}if(!ee&&X.current&&!J.current)if(S){if(G.current){let e=G.current.children[0];if(null!=e&&e.clientWidth&&null!=e&&e.clientHeight){let{isOrthographicCamera:t}=C;if(t||E)z.scale&&(Array.isArray(z.scale)?z.scale instanceof s.Pq0?X.current.scale.copy(z.scale.clone().divideScalar(1)):X.current.scale.set(1/z.scale[0],1/z.scale[1],1/z.scale[2]):X.current.scale.setScalar(1/z.scale));else{let t=(M||10)/400,r=e.clientWidth*t,n=e.clientHeight*t;X.current.scale.set(r,n,1)}J.current=!0}}}else{let t=H.children[0];if(null!=t&&t.clientWidth&&null!=t&&t.clientHeight){let e=1/L.factor,r=t.clientWidth*e,n=t.clientHeight*e;X.current.scale.set(r,n,1),J.current=!0}X.current.lookAt(e.camera.position)}});let ei=o.useMemo(()=>({vertexShader:S?void 0:`
          /*
            This shader is from the THREE's SpriteMaterial.
            We need to turn the backing plane into a Sprite
            (make it always face the camera) if "transfrom"
            is false.
          */
          #include <common>

          void main() {
            vec2 center = vec2(0., 1.);
            float rotation = 0.0;

            // This is somewhat arbitrary, but it seems to work well
            // Need to figure out how to derive this dynamically if it even matters
            float size = 0.03;

            vec4 mvPosition = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
            vec2 scale;
            scale.x = length( vec3( modelMatrix[ 0 ].x, modelMatrix[ 0 ].y, modelMatrix[ 0 ].z ) );
            scale.y = length( vec3( modelMatrix[ 1 ].x, modelMatrix[ 1 ].y, modelMatrix[ 1 ].z ) );

            bool isPerspective = isPerspectiveMatrix( projectionMatrix );
            if ( isPerspective ) scale *= - mvPosition.z;

            vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale * size;
            vec2 rotatedPosition;
            rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
            rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
            mvPosition.xy += rotatedPosition;

            gl_Position = projectionMatrix * mvPosition;
          }
      `,fragmentShader:`
        void main() {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        }
      `}),[S]);return o.createElement("group",(0,a.A)({},z,{ref:V}),D&&!ee&&o.createElement("mesh",{castShadow:b,receiveShadow:B,ref:X},E||o.createElement("planeGeometry",null),U||o.createElement("shaderMaterial",{side:s.$EB,vertexShader:ei.vertexShader,fragmentShader:ei.fragmentShader})))})},4358:(e,t,r)=>{r.d(t,{A:()=>a});var n=r(3366);let i={name:"list",size:24,node:[["path",{d:"M3 5h.01",key:"18ugdj"}],["path",{d:"M3 12h.01",key:"nlz23k"}],["path",{d:"M3 19h.01",key:"noohij"}],["path",{d:"M8 5h13",key:"1pao27"}],["path",{d:"M8 12h13",key:"1za7za"}],["path",{d:"M8 19h13",key:"m83p4d"}]]};i.node;let a=(0,n.A)(i)},7140:(e,t,r)=>{r.d(t,{f:()=>o});var n=r(2115),i=r(5339),a=r(6595);function o(e,t){let r=n.useRef(null),[o]=n.useState(()=>t?t instanceof i.B69?{current:t}:t:r),[l]=n.useState(()=>new i.Iw4(void 0));n.useLayoutEffect(()=>{t&&(o.current=t instanceof i.B69?t:t.current),l._root=o.current});let s=n.useRef({}),u=n.useMemo(()=>{let t={};return e.forEach(e=>Object.defineProperty(t,e.name,{enumerable:!0,get(){if(o.current)return s.current[e.name]||(s.current[e.name]=l.clipAction(e,o.current))},configurable:!0})),{ref:o,clips:e,actions:t,names:e.map(e=>e.name),mixer:l}},[e]);return(0,a.F)((e,t)=>l.update(t)),n.useEffect(()=>{let e=o.current;return()=>{s.current={},l.stopAllAction(),Object.values(u.actions).forEach(t=>{e&&l.uncacheAction(t,e)})}},[e]),u}},7212:(e,t,r)=>{r.d(t,{A:()=>a});var n=r(3366);let i={name:"chevron-right",size:24,node:[["path",{d:"m9 18 6-6-6-6",key:"mthhwq"}]]};i.node;let a=(0,n.A)(i)},8120:(e,t,r)=>{function n(e){let t=new Map,r=new Map,n=e.clone();return function e(t,r,n){n(t,r);for(let i=0;i<t.children.length;i++)e(t.children[i],r.children[i],n)}(e,n,function(e,n){t.set(n,e),r.set(e,n)}),n.traverse(function(e){if(!e.isSkinnedMesh)return;let n=t.get(e),i=n.skeleton.bones;e.skeleton=n.skeleton.clone(),e.bindMatrix.copy(n.bindMatrix),e.skeleton.bones=i.map(function(e){return r.get(e)}),e.bind(e.skeleton,e.bindMatrix)}),n}r.d(t,{o8:()=>n})},8462:(e,t,r)=>{r.d(t,{A:()=>a});var n=r(3366);let i={name:"map",size:24,node:[["path",{d:"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z",key:"169xi5"}],["path",{d:"M15 5.764v15",key:"1pn4in"}],["path",{d:"M9 3.236v15",key:"1uimfh"}]]};i.node;let a=(0,n.A)(i)},8587:(e,t,r)=>{r.d(t,{r:()=>n});let n=parseInt(r(5339).sPf.replace(/\D+/g,""))},8987:(e,t,r)=>{r.d(t,{A:()=>a});var n=r(3366);let i={name:"layout-grid",size:24,node:[["rect",{width:"7",height:"7",x:"3",y:"3",rx:"1",key:"1g98yp"}],["rect",{width:"7",height:"7",x:"14",y:"3",rx:"1",key:"6d4xhi"}],["rect",{width:"7",height:"7",x:"14",y:"14",rx:"1",key:"nxv5o0"}],["rect",{width:"7",height:"7",x:"3",y:"14",rx:"1",key:"1bb6yr"}]]};i.node;let a=(0,n.A)(i)}}]);
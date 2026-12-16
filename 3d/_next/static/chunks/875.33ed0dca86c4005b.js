"use strict";(self.webpackChunk_N_E=self.webpackChunk_N_E||[]).push([[875],{273:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"maximize-2",size:24,node:[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"m21 3-7 7",key:"1l2asr"}],["path",{d:"m3 21 7-7",key:"tjx5ai"}],["path",{d:"M9 21H3v-6",key:"wtvkvv"}]]};n.node;let a=(0,i.A)(n)},340:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"phone-off",size:24,node:[["path",{d:"M10.1 13.9a14 14 0 0 0 3.732 2.668 1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2 18 18 0 0 1-12.728-5.272",key:"1wngk7"}],["path",{d:"M22 2 2 22",key:"y4kqgn"}],["path",{d:"M4.76 13.582A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 .244.473",key:"10hv5p"}]]};n.node;let a=(0,i.A)(n)},738:(e,t,r)=>{r.d(t,{N:()=>l});var i=r(8945),n=r(6595),a=r(2115),o=r(641);let l=a.forwardRef(({makeDefault:e,camera:t,regress:r,domElement:l,enableDamping:s=!0,keyEvents:u=!1,onChange:h,onStart:d,onEnd:c,...m},v)=>{let f=(0,n.D)(e=>e.invalidate),p=(0,n.D)(e=>e.camera),x=(0,n.D)(e=>e.gl),g=(0,n.D)(e=>e.events),y=(0,n.D)(e=>e.setEvents),_=(0,n.D)(e=>e.set),M=(0,n.D)(e=>e.get),w=(0,n.D)(e=>e.performance),S=t||p,D=l||g.connected||x.domElement,T=a.useMemo(()=>new o.N(S),[S]);return(0,n.F)(()=>{T.enabled&&T.update()},-1),a.useEffect(()=>(u&&T.connect(!0===u?D:u),T.connect(D),()=>void T.dispose()),[u,D,r,T,f]),a.useEffect(()=>{let e=e=>{f(),r&&w.regress(),h&&h(e)},t=e=>{d&&d(e)},i=e=>{c&&c(e)};return T.addEventListener("change",e),T.addEventListener("start",t),T.addEventListener("end",i),()=>{T.removeEventListener("start",t),T.removeEventListener("end",i),T.removeEventListener("change",e)}},[h,d,c,T,f,y]),a.useEffect(()=>{if(e){let e=M().controls;return _({controls:T}),()=>_({controls:e})}},[e,T]),a.createElement("primitive",(0,i.A)({ref:v,object:T,enableDamping:s},m))})},2697:(e,t,r)=>{r.d(t,{d:()=>d});var i=r(8945),n=r(2115),a=r(5339),o=r(6595),l=r(8587);class s extends a.BKk{constructor(e=new a.I9Y){super({uniforms:{inputBuffer:new a.nc$(null),depthBuffer:new a.nc$(null),resolution:new a.nc$(new a.I9Y),texelSize:new a.nc$(new a.I9Y),halfTexelSize:new a.nc$(new a.I9Y),kernel:new a.nc$(0),scale:new a.nc$(1),cameraNear:new a.nc$(0),cameraFar:new a.nc$(1),minDepthThreshold:new a.nc$(0),maxDepthThreshold:new a.nc$(1),depthScale:new a.nc$(0),depthToBlurRatioBias:new a.nc$(.25)},fragmentShader:`#include <common>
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
        }`,blending:a.XIg,depthWrite:!1,depthTest:!1}),this.toneMapped=!1,this.setTexelSize(e.x,e.y),this.kernel=new Float32Array([0,1,2,2,3])}setTexelSize(e,t){this.uniforms.texelSize.value.set(e,t),this.uniforms.halfTexelSize.value.set(e,t).multiplyScalar(.5)}setResolution(e){this.uniforms.resolution.value.copy(e)}}class u{constructor({gl:e,resolution:t,width:r=500,height:i=500,minDepthThreshold:n=0,maxDepthThreshold:o=1,depthScale:l=0,depthToBlurRatioBias:u=.25}){this.renderToScreen=!1,this.renderTargetA=new a.nWS(t,t,{minFilter:a.k6q,magFilter:a.k6q,stencilBuffer:!1,depthBuffer:!1,type:a.ix0}),this.renderTargetB=this.renderTargetA.clone(),this.convolutionMaterial=new s,this.convolutionMaterial.setTexelSize(1/r,1/i),this.convolutionMaterial.setResolution(new a.I9Y(r,i)),this.scene=new a.Z58,this.camera=new a.i7d,this.convolutionMaterial.uniforms.minDepthThreshold.value=n,this.convolutionMaterial.uniforms.maxDepthThreshold.value=o,this.convolutionMaterial.uniforms.depthScale.value=l,this.convolutionMaterial.uniforms.depthToBlurRatioBias.value=u,this.convolutionMaterial.defines.USE_DEPTH=l>0;let h=new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),d=new Float32Array([0,0,2,0,0,2]),c=new a.LoY;c.setAttribute("position",new a.THS(h,3)),c.setAttribute("uv",new a.THS(d,2)),this.screen=new a.eaF(c,this.convolutionMaterial),this.screen.frustumCulled=!1,this.scene.add(this.screen)}render(e,t,r){let i,n,a,o=this.scene,l=this.camera,s=this.renderTargetA,u=this.renderTargetB,h=this.convolutionMaterial,d=h.uniforms;d.depthBuffer.value=t.depthTexture;let c=h.kernel,m=t;for(n=0,a=c.length-1;n<a;++n)i=(1&n)==0?s:u,d.kernel.value=c[n],d.inputBuffer.value=m.texture,e.setRenderTarget(i),e.render(o,l),m=i;d.kernel.value=c[n],d.inputBuffer.value=m.texture,e.setRenderTarget(this.renderToScreen?null:r),e.render(o,l)}}class h extends a._4j{constructor(e={}){super(e),this._tDepth={value:null},this._distortionMap={value:null},this._tDiffuse={value:null},this._tDiffuseBlur={value:null},this._textureMatrix={value:null},this._hasBlur={value:!1},this._mirror={value:0},this._mixBlur={value:0},this._blurStrength={value:.5},this._minDepthThreshold={value:.9},this._maxDepthThreshold={value:1},this._depthScale={value:0},this._depthToBlurRatioBias={value:.25},this._distortion={value:1},this._mixContrast={value:1},this.setValues(e)}onBeforeCompile(e){var t;null!=(t=e.defines)&&t.USE_UV||(e.defines.USE_UV=""),e.uniforms.hasBlur=this._hasBlur,e.uniforms.tDiffuse=this._tDiffuse,e.uniforms.tDepth=this._tDepth,e.uniforms.distortionMap=this._distortionMap,e.uniforms.tDiffuseBlur=this._tDiffuseBlur,e.uniforms.textureMatrix=this._textureMatrix,e.uniforms.mirror=this._mirror,e.uniforms.mixBlur=this._mixBlur,e.uniforms.mixStrength=this._blurStrength,e.uniforms.minDepthThreshold=this._minDepthThreshold,e.uniforms.maxDepthThreshold=this._maxDepthThreshold,e.uniforms.depthScale=this._depthScale,e.uniforms.depthToBlurRatioBias=this._depthToBlurRatioBias,e.uniforms.distortion=this._distortion,e.uniforms.mixContrast=this._mixContrast,e.vertexShader=`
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
      `)}get tDiffuse(){return this._tDiffuse.value}set tDiffuse(e){this._tDiffuse.value=e}get tDepth(){return this._tDepth.value}set tDepth(e){this._tDepth.value=e}get distortionMap(){return this._distortionMap.value}set distortionMap(e){this._distortionMap.value=e}get tDiffuseBlur(){return this._tDiffuseBlur.value}set tDiffuseBlur(e){this._tDiffuseBlur.value=e}get textureMatrix(){return this._textureMatrix.value}set textureMatrix(e){this._textureMatrix.value=e}get hasBlur(){return this._hasBlur.value}set hasBlur(e){this._hasBlur.value=e}get mirror(){return this._mirror.value}set mirror(e){this._mirror.value=e}get mixBlur(){return this._mixBlur.value}set mixBlur(e){this._mixBlur.value=e}get mixStrength(){return this._blurStrength.value}set mixStrength(e){this._blurStrength.value=e}get minDepthThreshold(){return this._minDepthThreshold.value}set minDepthThreshold(e){this._minDepthThreshold.value=e}get maxDepthThreshold(){return this._maxDepthThreshold.value}set maxDepthThreshold(e){this._maxDepthThreshold.value=e}get depthScale(){return this._depthScale.value}set depthScale(e){this._depthScale.value=e}get depthToBlurRatioBias(){return this._depthToBlurRatioBias.value}set depthToBlurRatioBias(e){this._depthToBlurRatioBias.value=e}get distortion(){return this._distortion.value}set distortion(e){this._distortion.value=e}get mixContrast(){return this._mixContrast.value}set mixContrast(e){this._mixContrast.value=e}}let d=n.forwardRef(({mixBlur:e=0,mixStrength:t=1,resolution:r=256,blur:l=[0,0],minDepthThreshold:s=.9,maxDepthThreshold:d=1,depthScale:c=0,depthToBlurRatioBias:m=.25,mirror:v=0,distortion:f=1,mixContrast:p=1,distortionMap:x,reflectorOffset:g=0,...y},_)=>{(0,o.e)({MeshReflectorMaterialImpl:h});let M=(0,o.D)(({gl:e})=>e),w=(0,o.D)(({camera:e})=>e),S=(0,o.D)(({scene:e})=>e),D=(l=Array.isArray(l)?l:[l,l])[0]+l[1]>0,T=l[0],U=l[1],B=n.useRef(null);n.useImperativeHandle(_,()=>B.current,[]);let[b]=n.useState(()=>new a.Zcv),[E]=n.useState(()=>new a.Pq0),[k]=n.useState(()=>new a.Pq0),[F]=n.useState(()=>new a.Pq0),[P]=n.useState(()=>new a.kn4),[R]=n.useState(()=>new a.Pq0(0,0,-1)),[A]=n.useState(()=>new a.IUQ),[z]=n.useState(()=>new a.Pq0),[$]=n.useState(()=>new a.Pq0),[W]=n.useState(()=>new a.IUQ),[C]=n.useState(()=>new a.kn4),[I]=n.useState(()=>new a.ubm),j=n.useCallback(()=>{var e;let t=B.current.parent||(null==(e=B.current)||null==(e=e.__r3f.parent)?void 0:e.object);if(!t||(k.setFromMatrixPosition(t.matrixWorld),F.setFromMatrixPosition(w.matrixWorld),P.extractRotation(t.matrixWorld),E.set(0,0,1),E.applyMatrix4(P),k.addScaledVector(E,g),z.subVectors(k,F),z.dot(E)>0))return;z.reflect(E).negate(),z.add(k),P.extractRotation(w.matrixWorld),R.set(0,0,-1),R.applyMatrix4(P),R.add(F),$.subVectors(k,R),$.reflect(E).negate(),$.add(k),I.position.copy(z),I.up.set(0,1,0),I.up.applyMatrix4(P),I.up.reflect(E),I.lookAt($),I.far=w.far,I.updateMatrixWorld(),I.projectionMatrix.copy(w.projectionMatrix),C.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),C.multiply(I.projectionMatrix),C.multiply(I.matrixWorldInverse),C.multiply(t.matrixWorld),b.setFromNormalAndCoplanarPoint(E,k),b.applyMatrix4(I.matrixWorldInverse),A.set(b.normal.x,b.normal.y,b.normal.z,b.constant);let r=I.projectionMatrix;W.x=(Math.sign(A.x)+r.elements[8])/r.elements[0],W.y=(Math.sign(A.y)+r.elements[9])/r.elements[5],W.z=-1,W.w=(1+r.elements[10])/r.elements[14],A.multiplyScalar(2/A.dot(W)),r.elements[2]=A.x,r.elements[6]=A.y,r.elements[10]=A.z+1,r.elements[14]=A.w},[w,g]),[q,N,L,H]=n.useMemo(()=>{let i={minFilter:a.k6q,magFilter:a.k6q,type:a.ix0},n=new a.nWS(r,r,i);n.depthBuffer=!0,n.depthTexture=new a.VCu(r,r),n.depthTexture.format=a.zdS,n.depthTexture.type=a.cHt;let o=new a.nWS(r,r,i),l=new u({gl:M,resolution:r,width:T,height:U,minDepthThreshold:s,maxDepthThreshold:d,depthScale:c,depthToBlurRatioBias:m}),h={mirror:v,textureMatrix:C,mixBlur:e,tDiffuse:n.texture,tDepth:n.depthTexture,tDiffuseBlur:o.texture,hasBlur:D,mixStrength:t,minDepthThreshold:s,maxDepthThreshold:d,depthScale:c,depthToBlurRatioBias:m,distortion:f,distortionMap:x,mixContrast:p,"defines-USE_BLUR":D?"":void 0,"defines-USE_DEPTH":c>0?"":void 0,"defines-USE_DISTORTION":x?"":void 0};return[n,o,l,h]},[M,T,U,C,r,v,D,e,t,s,d,c,m,f,x,p]);return(0,o.F)(()=>{var e;let t=B.current.parent||(null==(e=B.current)||null==(e=e.__r3f.parent)?void 0:e.object);if(!t)return;t.visible=!1;let r=M.xr.enabled,i=M.shadowMap.autoUpdate;j(),M.xr.enabled=!1,M.shadowMap.autoUpdate=!1,M.setRenderTarget(q),M.state.buffers.depth.setMask(!0),M.autoClear||M.clear(),M.render(S,I),D&&L.render(M,q,N),M.xr.enabled=r,M.shadowMap.autoUpdate=i,t.visible=!0,M.setRenderTarget(null)}),n.createElement("meshReflectorMaterialImpl",(0,i.A)({attach:"material",key:"key"+H["defines-USE_BLUR"]+H["defines-USE_DEPTH"]+H["defines-USE_DISTORTION"],ref:B},H,y))})},3646:(e,t,r)=>{let i,n;r.d(t,{E:()=>y});var a=r(8945),o=r(2115),l=r(2669),s=r(5339),u=r(6595);let h=new s.Pq0,d=new s.Pq0,c=new s.Pq0,m=new s.I9Y;function v(e,t,r){let i=h.setFromMatrixPosition(e.matrixWorld);i.project(t);let n=r.width/2,a=r.height/2;return[i.x*n+n,-(i.y*a)+a]}let f=e=>1e-10>Math.abs(e)?0:e;function p(e,t,r=""){let i="matrix3d(";for(let r=0;16!==r;r++)i+=f(t[r]*e.elements[r])+(15!==r?",":")");return r+i}let x=(i=[1,-1,1,1,1,-1,1,1,1,-1,1,1,1,-1,1,1],e=>p(e,i)),g=(n=e=>[1/e,1/e,1/e,1,-1/e,-1/e,-1/e,-1,1/e,1/e,1/e,1,1,1,1,1],(e,t)=>p(e,n(t),"translate(-50%,-50%)")),y=o.forwardRef(({children:e,eps:t=.001,style:r,className:i,prepend:n,center:p,fullscreen:y,portal:_,distanceFactor:M,sprite:w=!1,transform:S=!1,occlude:D,onOcclude:T,castShadow:U,receiveShadow:B,material:b,geometry:E,zIndexRange:k=[0x1000037,0],calculatePosition:F=v,as:P="div",wrapperClass:R,pointerEvents:A="auto",...z},$)=>{let{gl:W,camera:C,scene:I,size:j,raycaster:q,events:N,viewport:L}=(0,u.D)(),[H]=o.useState(()=>document.createElement(P)),V=o.useRef(null),O=o.useRef(null),Y=o.useRef(0),Z=o.useRef([0,0]),G=o.useRef(null),Q=o.useRef(null),K=(null==_?void 0:_.current)||N.connected||W.domElement.parentNode,X=o.useRef(null),J=o.useRef(!1),ee=o.useMemo(()=>D&&"blending"!==D||Array.isArray(D)&&D.length&&function(e){return e&&"object"==typeof e&&"current"in e}(D[0]),[D]);o.useLayoutEffect(()=>{let e=W.domElement;D&&"blending"===D?(e.style.zIndex=`${Math.floor(k[0]/2)}`,e.style.position="absolute",e.style.pointerEvents="none"):(e.style.zIndex=null,e.style.position=null,e.style.pointerEvents=null)},[D]),o.useLayoutEffect(()=>{if(O.current){let e=V.current=l.createRoot(H);if(I.updateMatrixWorld(),S)H.style.cssText="position:absolute;top:0;left:0;pointer-events:none;overflow:hidden;";else{let e=F(O.current,C,j);H.style.cssText=`position:absolute;top:0;left:0;transform:translate3d(${e[0]}px,${e[1]}px,0);transform-origin:0 0;`}return K&&(n?K.prepend(H):K.appendChild(H)),()=>{K&&K.removeChild(H),e.unmount()}}},[K,S]),o.useLayoutEffect(()=>{R&&(H.className=R)},[R]);let et=o.useMemo(()=>S?{position:"absolute",top:0,left:0,width:j.width,height:j.height,transformStyle:"preserve-3d",pointerEvents:"none"}:{position:"absolute",transform:p?"translate3d(-50%,-50%,0)":"none",...y&&{top:-j.height/2,left:-j.width/2,width:j.width,height:j.height},...r},[r,p,y,j,S]),er=o.useMemo(()=>({position:"absolute",pointerEvents:A}),[A]);o.useLayoutEffect(()=>{var t,n;J.current=!1,S?null==(t=V.current)||t.render(o.createElement("div",{ref:G,style:et},o.createElement("div",{ref:Q,style:er},o.createElement("div",{ref:$,className:i,style:r,children:e})))):null==(n=V.current)||n.render(o.createElement("div",{ref:$,style:et,className:i,children:e}))});let ei=o.useRef(!0);(0,u.F)(e=>{if(O.current){C.updateMatrixWorld(),O.current.updateWorldMatrix(!0,!1);let e=S?Z.current:F(O.current,C,j);if(S||Math.abs(Y.current-C.zoom)>t||Math.abs(Z.current[0]-e[0])>t||Math.abs(Z.current[1]-e[1])>t){let t=function(e,t){let r=h.setFromMatrixPosition(e.matrixWorld),i=d.setFromMatrixPosition(t.matrixWorld),n=r.sub(i),a=t.getWorldDirection(c);return n.angleTo(a)>Math.PI/2}(O.current,C),r=!1;ee&&(Array.isArray(D)?r=D.map(e=>e.current):"blending"!==D&&(r=[I]));let i=ei.current;r?ei.current=function(e,t,r,i){let n=h.setFromMatrixPosition(e.matrixWorld),a=n.clone();a.project(t),m.set(a.x,a.y),r.setFromCamera(m,t);let o=r.intersectObjects(i,!0);if(o.length){let e=o[0].distance;return n.distanceTo(r.ray.origin)<e}return!0}(O.current,C,q,r)&&!t:ei.current=!t,i!==ei.current&&(T?T(!ei.current):H.style.display=ei.current?"block":"none");let n=Math.floor(k[0]/2),a=D?ee?[k[0],n]:[n-1,0]:k;if(H.style.zIndex=`${function(e,t,r){if(t instanceof s.ubm||t instanceof s.qUd){let i=h.setFromMatrixPosition(e.matrixWorld),n=d.setFromMatrixPosition(t.matrixWorld),a=i.distanceTo(n),o=(r[1]-r[0])/(t.far-t.near),l=r[1]-o*t.far;return Math.round(o*a+l)}}(O.current,C,a)}`,S){let[e,t]=[j.width/2,j.height/2],r=C.projectionMatrix.elements[5]*t,{isOrthographicCamera:i,top:n,left:a,bottom:o,right:l}=C,s=x(C.matrixWorldInverse),u=i?`scale(${r})translate(${f(-(l+a)/2)}px,${f((n+o)/2)}px)`:`translateZ(${r}px)`,h=O.current.matrixWorld;w&&((h=C.matrixWorldInverse.clone().transpose().copyPosition(h).scale(O.current.scale)).elements[3]=h.elements[7]=h.elements[11]=0,h.elements[15]=1),H.style.width=j.width+"px",H.style.height=j.height+"px",H.style.perspective=i?"":`${r}px`,G.current&&Q.current&&(G.current.style.transform=`${u}${s}translate(${e}px,${t}px)`,Q.current.style.transform=g(h,1/((M||10)/400)))}else{let t=void 0===M?1:function(e,t){if(t instanceof s.qUd)return t.zoom;if(!(t instanceof s.ubm))return 1;{let r=h.setFromMatrixPosition(e.matrixWorld),i=d.setFromMatrixPosition(t.matrixWorld);return 1/(2*Math.tan(t.fov*Math.PI/180/2)*r.distanceTo(i))}}(O.current,C)*M;H.style.transform=`translate3d(${e[0]}px,${e[1]}px,0) scale(${t})`}Z.current=e,Y.current=C.zoom}}if(!ee&&X.current&&!J.current)if(S){if(G.current){let e=G.current.children[0];if(null!=e&&e.clientWidth&&null!=e&&e.clientHeight){let{isOrthographicCamera:t}=C;if(t||E)z.scale&&(Array.isArray(z.scale)?z.scale instanceof s.Pq0?X.current.scale.copy(z.scale.clone().divideScalar(1)):X.current.scale.set(1/z.scale[0],1/z.scale[1],1/z.scale[2]):X.current.scale.setScalar(1/z.scale));else{let t=(M||10)/400,r=e.clientWidth*t,i=e.clientHeight*t;X.current.scale.set(r,i,1)}J.current=!0}}}else{let t=H.children[0];if(null!=t&&t.clientWidth&&null!=t&&t.clientHeight){let e=1/L.factor,r=t.clientWidth*e,i=t.clientHeight*e;X.current.scale.set(r,i,1),J.current=!0}X.current.lookAt(e.camera.position)}});let en=o.useMemo(()=>({vertexShader:S?void 0:`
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
      `}),[S]);return o.createElement("group",(0,a.A)({},z,{ref:O}),D&&!ee&&o.createElement("mesh",{castShadow:U,receiveShadow:B,ref:X},E||o.createElement("planeGeometry",null),b||o.createElement("shaderMaterial",{side:s.$EB,vertexShader:en.vertexShader,fragmentShader:en.fragmentShader})))})},4358:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"list",size:24,node:[["path",{d:"M3 5h.01",key:"18ugdj"}],["path",{d:"M3 12h.01",key:"nlz23k"}],["path",{d:"M3 19h.01",key:"noohij"}],["path",{d:"M8 5h13",key:"1pao27"}],["path",{d:"M8 12h13",key:"1za7za"}],["path",{d:"M8 19h13",key:"m83p4d"}]]};n.node;let a=(0,i.A)(n)},6133:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"video",size:24,node:[["path",{d:"m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5",key:"ftymec"}],["rect",{x:"2",y:"6",width:"14",height:"12",rx:"2",key:"158x01"}]]};n.node;let a=(0,i.A)(n)},7212:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"chevron-right",size:24,node:[["path",{d:"m9 18 6-6-6-6",key:"mthhwq"}]]};n.node;let a=(0,i.A)(n)},8462:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"map",size:24,node:[["path",{d:"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z",key:"169xi5"}],["path",{d:"M15 5.764v15",key:"1pn4in"}],["path",{d:"M9 3.236v15",key:"1uimfh"}]]};n.node;let a=(0,i.A)(n)},8587:(e,t,r)=>{r.d(t,{r:()=>i});let i=parseInt(r(5339).sPf.replace(/\D+/g,""))},8987:(e,t,r)=>{r.d(t,{A:()=>a});var i=r(3366);let n={name:"layout-grid",size:24,node:[["rect",{width:"7",height:"7",x:"3",y:"3",rx:"1",key:"1g98yp"}],["rect",{width:"7",height:"7",x:"14",y:"3",rx:"1",key:"6d4xhi"}],["rect",{width:"7",height:"7",x:"14",y:"14",rx:"1",key:"nxv5o0"}],["rect",{width:"7",height:"7",x:"3",y:"14",rx:"1",key:"1bb6yr"}]]};n.node;let a=(0,i.A)(n)}}]);
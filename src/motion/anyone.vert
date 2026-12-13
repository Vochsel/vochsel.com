#version 300 es
precision highp float;
precision highp int;
layout(location=0) in uint index;
uniform highp sampler2D motion;
uniform highp sampler2D sh;
uniform float time, focal;
uniform vec2 viewport;
uniform mat4 view;
uniform vec3 eye;
uniform vec3 portraitOrigin;
uniform bool angular, suppressStreaks;
uniform int fixedCount, faceOffset, faceStart;
out vec2 uv;
flat out vec4 color;

ivec2 address(int k) { return ivec2(k % 4096, k / 4096); }
vec4 param(int slot) {
  int i = int(index);
  int base = i < fixedCount ? 5*i : faceOffset + 5*(i-fixedCount);
  return texelFetch(motion, address(base + slot), 0);
}

// Real SH, in 4DAnyone / Graphdeco order. Direction is from the camera to the moving center.
vec3 radiance(vec3 d, int row) {
  vec3 rgb = vec3(0.5) + 0.282094792 * param(4).xyz;
  if (angular && row >= 0) {
    float x=d.x, y=d.y, z=d.z;
    float b[15] = float[15](
      -0.488602512*y, 0.488602512*z, -0.488602512*x,
      1.092548431*x*y, -1.092548431*y*z, 0.315391565*(3.0*z*z-1.0),
      -1.092548431*x*z, 0.546274215*(x*x-y*y),
      -0.590043590*y*(3.0*x*x-y*y), 2.890611443*x*y*z,
      -0.457045799*y*(5.0*z*z-1.0), 0.373176333*z*(5.0*z*z-3.0),
      -0.457045799*x*(5.0*z*z-1.0), 1.445305721*z*(x*x-y*y),
      -0.590043590*x*(x*x-3.0*y*y));
    for(int i=0;i<15;i++) rgb += b[i]*texelFetch(sh, address(16*row+i), 0).rgb;
  }
  return clamp(rgb, 0.0, 1.0);
}

void main() {
  vec4 pos = param(0), vel = param(1), a = param(2), b = param(3);
  float dt = time-pos.w;
  vec3 center = pos.xyz + vel.xyz*dt;
  vec3 p = (view*vec4(center,1)).xyz;
  float iz = -1.0/p.z;
  mat3 cov = mat3(a.xyz, vec3(a.y,b.xy), vec3(a.z,b.yz));
  mat3 r = mat3(view);
  mat3 camera = r*cov*transpose(r);
  vec3 u = vec3(1,0,p.x*iz)*focal*iz;
  vec3 v = vec3(0,1,p.y*iz)*focal*iz;
  // Cholesky factor of the projected covariance with the gsplat pixel filter.
  float xx = sqrt(max(0.3, dot(u,camera*u)+0.3));
  float yx = dot(u,camera*v)/xx;
  float yy = sqrt(max(0.3, dot(v,camera*v)+0.3-yx*yx));
  uv = vec2((gl_VertexID & 1)==0 ? -3.4:3.4, gl_VertexID<2 ? -3.4:3.4);
  vec2 pixel = focal*p.xy*iz + mat2(xx,yx,0,yy)*uv;
  gl_Position = vec4(2.0*pixel/viewport, 0, 1);
  float t = dt/vel.w;
  float opacity = a.w*exp(-0.5*t*t);
  // When the camera comes close to an outlier, the perspective Jacobian
  // can project its covariance across the entire image. Fade near the
  // training rasterizer's guard band, including offscreen centers.
  if (suppressStreaks) {
    vec2 ndc = abs(2.0*focal*p.xy*iz/viewport);
    opacity *= 1.0-smoothstep(1.18,1.38,max(ndc.x,ndc.y));
    float extent = max(xx,length(vec2(yx,yy)))/viewport.y;
    opacity *= 1.0-smoothstep(0.07,0.15,extent);
  }
  if (suppressStreaks && int(index) < fixedCount) {
    // Projected eigenvalue ratio with a floor in world units. A constant
    // physical threshold makes this independent of display pixel density.
    float sx = dot(u,camera*u), sy = dot(v,camera*v), xy = dot(u,camera*v);
    float gap = length(vec2(sx-sy,2.0*xy));
    float world = 0.5 / (focal*iz*focal*iz);
    float major = sqrt(max(0.0,(sx+sy+gap)*world));
    float minor = sqrt(max(0.000009,(sx+sy-gap)*world));
    float strength = smoothstep(0.035,0.090,major)*smoothstep(8.0,22.0,major/minor);
    opacity *= 1.0-0.88*strength;
  }
  vec3 rgb = radiance(normalize(center-eye),int(b.w));
  if (portraitOrigin.y > 0.0 && int(index) < fixedCount) {
    // The refinement was fitted from six front-facing views. Transition back
    // to the 24-camera field before extrapolated SH start breaking up in profile.
    if (int(index) >= faceStart)
      opacity *= smoothstep(0.59,0.82,normalize(eye-portraitOrigin).z);
    // The silhouette of dark curls contains bright, saturated residuals from
    // the generated backgrounds. Leave the face and tracked eyes untouched.
    vec3 h = (center - portraitOrigin);
    float shell = smoothstep(0.81,1.12,max(abs(h.x),max(h.y+0.12, 0.10-h.z)));
    shell *= smoothstep(-1.94,-1.44,h.y);
    float brightness = dot(rgb,vec3(0.25,0.57,0.18));
    float stray = max(abs(rgb.b-rgb.g)-0.12, max(rgb.g-rgb.r,rgb.b-rgb.r));
    float amount = max(smoothstep(0.04,0.22,stray),smoothstep(0.34,0.77,brightness));
    float mask = shell*amount;
    float isolated = smoothstep(0.40,0.76,rgb.r - max(rgb.b,rgb.g));
    opacity *= 1.0 - (0.98*smoothstep(0.65,1.05,max(abs(h.x),-h.y-0.12))*isolated);
    rgb = mix(rgb, min(0.18,brightness)*vec3(1.12,0.90,0.85),mask);
    opacity *= 1.0 - mask*0.84;
  }
  color = vec4(rgb,opacity);
}

export const foundryShader = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler,depthMap,sunMap;
uniform mat4 rotation,sunMatrix;
uniform vec3 eye;
uniform vec2 frustum;
uniform float power,clock;
#ifdef WORLD_DEPTH
uniform vec2 clipRange;
#endif

float depthAt(vec2 uv) {
#ifdef WORLD_DEPTH
  return clipRange.x / (1. - texture2D(depthMap,uv).r * clipRange.y);
#else
  float d = -texture2D(depthMap,uv).r;
  return d>0.0 ? d : 270.0;
#endif
}

float horizon(vec2 uv,float z,float radius) {
  float delta = z-depthAt(uv);
  return clamp((delta-.015)/radius,-1.,1.)*(1.-smoothstep(.48,1.45,abs(delta)));
}

float occlusion(float z,float jitter) {
  float ao=0.;
  for(int i=0;i<8;i++){
    float angle=float(i)*2.4+jitter;
    float radius=.07+float(i)*.055;
    vec2 offset=vec2(cos(angle),sin(angle))*radius/(2.*frustum*z);
    ao+=max(0.,horizon(vUV+offset,z,radius)+horizon(vUV-offset,z,radius));
  }
  return 1.-min(.46,ao*.092);
}

float sunlight(vec3 p) {
  vec3 q=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  return mix(step(q.z,texture2D(sunMap,q.xy).r),1.,smoothstep(.45,.5,edge));
}

#ifdef TOUR_GROUNDS
uniform vec3 shafts,weather,spotA,spotB;
uniform vec4 aim,mistColor;
float outsideFloor(vec2 p){
  vec4 ramps=clamp((vec4(p.x,-p.x,-p.y,p.y)-44.)/24.,0.,1.);
  return dot(ramps,vec4(5.,-3.,6.,-4.));
}
float beam(vec3 ray,float distanceToSurface,vec3 start,vec2 tilt){
  float base=outsideFloor(start.xz);
  float ht=start.y-eye.y;
  vec2 origin=eye.xz-start.xz-tilt*ht;
  vec2 slope=ray.xz+tilt*ray.y;
  float speed=max(dot(slope,slope),.00001);
  float center=-dot(origin,slope)/speed;
  vec2 closest=origin+slope*center;
  float span=(6.5+mistColor.a*6.8)-dot(closest,closest);
  if(span<=0.)return 0.;
  float see=sqrt(span/speed);
  float vertical=abs(ray.y)<.00001?.00001:ray.y;
  float bottom=(base-eye.y)/vertical,top=ht/vertical;
  float left=max(max(center-see,min(bottom,top)),0.);
  float right=min(min(center+see,max(bottom,top)),distanceToSurface);
  if(right<=left)return 0.;
  float stepSize=(right-left)/10.;
  float density=0.;
  for(int i=0;i<10;i++){
    float t=left+(float(i)+.5)*stepSize;
    float h=ht-ray.y*t;
    vec2 offset=origin+t*slope;
    float rad=.47+.154*h+mistColor.a*(.22+.10*h);
    float weight=max(0.,1.-dot(offset,offset)/(rad*rad));
    density+=weight*(.5+.5*weight)*(.65+.13*sin(t*.73+clock*.61+offset.x*4.));
  }
  return density*stepSize;
}
vec3 scatter(vec3 ray,float distanceToSurface,float jitter){
  float stride=min(distanceToSurface,86.)/16.;
  float sun=0.,mist=0.,drift=0.;
  float glare=pow(max(0.,dot(ray,normalize(vec3(-.85,.54,-.38)))),9.);
  for(int i=0;i<16;i++){
    vec3 p=eye+ray*((float(i)+jitter)*stride);
    float h=max(0.,p.y-outsideFloor(p.xz));
    float low=exp(-h*.83);
    float swirl=sin(.22*p.x+.13*p.z+.44*clock+sin(.47*p.z-p.x*.17)+p.y*1.12);
    float mass=.68+.28*swirl;
    float lit=sunlight(p);
    sun+=lit*(.64+low)*mass;
    mist+=low*mass*mass*(.47+lit);
    drift+=lit*max(0.,swirl-.51)*exp(-h*.14);
  }
  float stage=beam(ray,distanceToSurface,spotA,aim.xy)+beam(ray,distanceToSurface,spotB,aim.zw);
  return stride*(sun*shafts*(.00225+.011*glare)+(mist*.023+drift*.0088)*weather)+
    mistColor.rgb*stage;
}
#else
vec3 scatter(vec3 ray,float distanceToSurface,float jitter){
  float stride=min(distanceToSurface,68.)/28.;
  float sun=0.,ash=0.,blue=0.,mist=0.,iron=0.;
  for(int i=0;i<28;i++){
    vec3 p=eye+ray*((float(i)+jitter)*stride);
    float density=.76+.24*sin(.55*p.x+clock*.45+sin(p.z*.72)+p.y*1.6);
    float low=exp(-max(0.,p.y)*.64);
    sun+=sunlight(p)*density*(.43+.75*low);
    ash+=density*low;
    float drop=10.22-p.y;
    vec2 axis=vec2(abs(p.x)-4.+.22*drop,p.z+15.-.72*drop);
    float radius=.28+.175*drop;
    vec2 sideAxis=vec2(abs(p.x)-6.7-.41*drop,p.z+15.-1.03*drop);
    float cone=.28+.178*drop;
    float shafts=max(0.,1.-dot(sideAxis,sideAxis)/max(.01,cone*cone))+
                 max(0.,1.-dot(axis,axis)/max(.01,radius*radius));
    blue+=density*shafts*step(0.,drop)*step(0.,p.y);
    float nearDeck=max(0.,1.-abs(p.y-.7)*.54);
    mist+=nearDeck*nearDeck*density*max(0.,1.-abs(p.z+11.)*.18);
    vec2 pour=vec2(abs(p.x)-24.,p.z-(p.x>0.?-1.:7.4));
    iron+=density*max(0.,1.-dot(pour,pour)*.026)*(1.-smoothstep(1.,8.,p.y));
  }
  float glare=pow(max(0.,dot(ray,normalize(vec3(-.85,.54,-.38)))),6.);
  float spots=mix(.156,.222,power)*smoothstep(0.,4.,length(eye.xz-vec2(0.,-16.))+1.8);
  return stride*(sun*vec3(1.,.51,.19)*(.0055+.021*glare)+ash*vec3(.008,.002,.001)+
    blue*vec3(.12,.72,1.)*spots+mist*vec3(.026,.031,.033)+iron*vec3(.074,.023,.003));
}

#endif
void main(){
  vec3 color=texture2D(textureSampler,vUV).rgb;
  float z=depthAt(vUV);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 ray=mat3(rotation)*vec3((vUV*2.-1.)*frustum,-1.);
  if(z>.85){
    if(z<58.) color*=mix(1.,occlusion(z,jitter*3.14),smoothstep(.85,1.35,z));
    vec3 haze=scatter(normalize(ray),z*length(ray),jitter);
    color+=haze*(1.-color)*smoothstep(.85,1.35,z);
  }
#ifdef TOUR_GROUNDS
  float grey=dot(color,vec3(.2126,.7152,.0722));
  float cool=1.-smoothstep(.07,.49,grey);
  color=mix(vec3(grey),color,1.08);
  color+=vec3(-.012,.003,.026)*cool*(.4+color);
  color=.015+color*(.86+.44*smoothstep(.04,.68,grey));
  vec3 shoulder=max(color-.68,vec3(0.));
  color=max(vec3(0.),min(color,vec3(.68))+shoulder/(1.+shoulder*1.72));
#else
  color=clamp((color-.24)*1.07+.24,0.,1.);
#endif
  vec2 edge=vUV-.5;
  gl_FragColor=vec4(color*(1.-.33*dot(edge,edge)),1.);
}`

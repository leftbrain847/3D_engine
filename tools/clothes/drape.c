// drape: an offline cloth simulator for sewn garments (tools/clothes/README.md). Small-step XPBD (one iteration, many substeps) on flat
// pattern pieces: warp, weft and bias strain per triangle (measured against the pattern, so the cloth keeps the size it
// was cut to), bending, seams that draw closed, friction on a posed body, and cloth against cloth.
//   gcc -O3 -march=native -ffast-math -fopenmp -shared -fPIC -o libdrape.so drape.c -lm
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <omp.h>
typedef float f;
typedef struct {
  int n, nt, nb, ns, np;          // particles, triangles, bends, seams, pins
  f *x, *v, *w;                   // position, velocity, inverse mass (3n, 3n, n)
  const int *tri; const f *uv;    // triangles (3nt); pattern position per particle (2n), metres (self-collision's neighbours)
  const f *tuv;                   // pattern position per triangle corner (6nt): a seam's particle lies on two pieces
  const int *bend; const f *bendL, *bendK; // opposite vertices across an edge (2nb), rest distance, compliance
  const int *seam; const f *seamK;  // particle pairs sewn together (2ns), compliance
  const int *pin; const f *pinB; const int *pinT; const f *pinO; const f *pinK; // pins: particle, triangle bary (3np), body triangle, stand-off, compliance
  const f *thick;                 // per particle: how far off the body
  const f *stretch;               // per particle: compliance scales (warp, weft, bias) 3n
  const f *rest0;                 // per particle: scale of the pattern (a gathered or elastic part < 1) 2n (u, v)
  const unsigned char *layer;     // per particle: a cloth layer (self-collision keeps layers in order: higher outside)
} Cloth;
typedef struct { int nv, nt; const int *tri; } Body;
typedef struct { f dt; int sub; f g, damp, mu, selfD, ks, kw, kb; f maxv; int self; f seamPull; } Par;

static inline f dot(const f *a, const f *b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
static void vnormals(const f *p, int nv, const int *t, int nt, f *n) {
  memset(n, 0, sizeof(f)*3*nv);
  for (int i=0;i<nt;i++){ const f *a=p+3*t[3*i],*b=p+3*t[3*i+1],*c=p+3*t[3*i+2]; f u[3],v[3],m[3]; for(int k=0;k<3;k++){u[k]=b[k]-a[k];v[k]=c[k]-a[k];}
    m[0]=u[1]*v[2]-u[2]*v[1]; m[1]=u[2]*v[0]-u[0]*v[2]; m[2]=u[0]*v[1]-u[1]*v[0]; for(int q=0;q<3;q++) for(int k=0;k<3;k++) n[3*t[3*i+q]+k]+=m[k]; }
  for (int i=0;i<nv;i++){ f l=sqrtf(dot(n+3*i,n+3*i))+1e-20f; for(int k=0;k<3;k++) n[3*i+k]/=l; }
}
// closest point on a triangle -> bary
static f closest(const f *p,const f *a,const f *b,const f *c,f *w){
  f ab[3],ac[3],ap[3]; for(int k=0;k<3;k++){ab[k]=b[k]-a[k];ac[k]=c[k]-a[k];ap[k]=p[k]-a[k];}
  f d1=dot(ab,ap),d2=dot(ac,ap); if(d1<=0&&d2<=0){w[0]=1;w[1]=w[2]=0;goto e;}
  { f bp[3]; for(int k=0;k<3;k++)bp[k]=p[k]-b[k]; f d3=dot(ab,bp),d4=dot(ac,bp); if(d3>=0&&d4<=d3){w[1]=1;w[0]=w[2]=0;goto e;}
  f vc=d1*d4-d3*d2; if(vc<=0&&d1>=0&&d3<=0){f v=d1/(d1-d3);w[0]=1-v;w[1]=v;w[2]=0;goto e;}
  f cp[3]; for(int k=0;k<3;k++)cp[k]=p[k]-c[k]; f d5=dot(ab,cp),d6=dot(ac,cp); if(d6>=0&&d5<=d6){w[2]=1;w[0]=w[1]=0;goto e;}
  f vb=d5*d2-d1*d6; if(vb<=0&&d2>=0&&d6<=0){f v=d2/(d2-d6);w[0]=1-v;w[1]=0;w[2]=v;goto e;}
  f va=d3*d6-d5*d4; if(va<=0&&(d4-d3)>=0&&(d5-d6)>=0){f v=(d4-d3)/((d4-d3)+(d5-d6));w[0]=0;w[1]=1-v;w[2]=v;goto e;}
  f dn=1/(va+vb+vc); w[1]=vb*dn;w[2]=vc*dn;w[0]=1-w[1]-w[2]; }
e:; f s=0; for(int k=0;k<3;k++){f q=w[0]*a[k]+w[1]*b[k]+w[2]*c[k]-p[k];s+=q*q;} return s;
}
#define H(x,y,z,m) ((unsigned)((x)*73856093u ^ (y)*19349663u ^ (z)*83492791u) & (m))
typedef struct { unsigned mask; int *head,*next,*item; int cap,n; f cell; } Hash;
static void hinit(Hash *h, unsigned bits, int cap, f cell){ h->mask=(1u<<bits)-1; h->head=malloc(sizeof(int)*(h->mask+1)); h->next=malloc(sizeof(int)*cap); h->item=malloc(sizeof(int)*cap); h->cap=cap; h->cell=cell; }
static void hclear(Hash *h){ memset(h->head,-1,sizeof(int)*(h->mask+1)); h->n=0; }
static void hput(Hash *h,int x,int y,int z,int it){ if(h->n>=h->cap){h->cap*=2;h->next=realloc(h->next,sizeof(int)*h->cap);h->item=realloc(h->item,sizeof(int)*h->cap);} unsigned k=H(x,y,z,h->mask); h->item[h->n]=it; h->next[h->n]=h->head[k]; h->head[k]=h->n++; }
static void hfree(Hash *h){ free(h->head);free(h->next);free(h->item); }

// frames body poses (nk x nv x 3), played over `frames` steps (keys spaced evenly); returns the worst stretch at the end
f drape(Cloth *C, Body *B, const f *poses, int nk, int frames, const Par *P) {
  int n=C->n; f *x=C->x,*v=C->v; const f *w=C->w;
  f *xp=malloc(sizeof(f)*3*n), *b0=malloc(sizeof(f)*3*B->nv), *b1=malloc(sizeof(f)*3*B->nv), *bn=malloc(sizeof(f)*3*B->nv), *bn1=malloc(sizeof(f)*3*B->nv);
  int *ct=malloc(sizeof(int)*n); f *cb=malloc(sizeof(f)*3*n); 
  // inverse pattern matrices
  f *D=malloc(sizeof(f)*5*C->nt);
  for(int t=0;t<C->nt;t++){ const int *q=C->tri+3*t; f su=0,sv=0; for(int k=0;k<3;k++){su+=C->rest0[2*q[k]]/3;sv+=C->rest0[2*q[k]+1]/3;}
    f u1=(C->tuv[6*t+2]-C->tuv[6*t])*su,v1=(C->tuv[6*t+3]-C->tuv[6*t+1])*sv,u2=(C->tuv[6*t+4]-C->tuv[6*t])*su,v2=(C->tuv[6*t+5]-C->tuv[6*t+1])*sv;
    f det=u1*v2-u2*v1; f id=1/det; D[5*t]=v2*id; D[5*t+1]=-v1*id; D[5*t+2]=-u2*id; D[5*t+3]=u1*id; D[5*t+4]=fabsf(det)*0.5f; }
  Hash bh,sh; hinit(&bh,17,B->nt*8,0.03f); hinit(&sh,18,n,P->selfD*1.6f);
  int pc=0,pcap=n*8; int *pr=malloc(sizeof(int)*2*pcap); f *pd=malloc(sizeof(f)*pcap);
  memcpy(b0,poses,sizeof(f)*3*B->nv);
  f h=P->dt/P->sub, ih2=1/(h*h);
  for(int fr=0;fr<frames;fr++){
    f kt=frames>1?(f)(fr+1)/frames*(nk-1):0; int k0=(int)kt; if(k0>nk-2)k0=nk-2; if(k0<0)k0=0; f a=nk>1?kt-k0:0; if(a>1)a=1;
    const f *K0=poses+3*(size_t)B->nv*k0,*K1=nk>1?K0+3*B->nv:K0; for(int i=0;i<3*B->nv;i++) b1[i]=K0[i]+(K1[i]-K0[i])*a;
    vnormals(b0,B->nv,B->tri,B->nt,bn); vnormals(b1,B->nv,B->tri,B->nt,bn1);
    // triangles into the hash
    hclear(&bh); f R=0.03f;
    for(int t=0;t<B->nt;t++){ f lo[3],hi[3]; for(int k=0;k<3;k++){lo[k]=1e9;hi[k]=-1e9;for(int q=0;q<3;q++){f a_=b1[3*B->tri[3*t+q]+k];if(a_<lo[k])lo[k]=a_;if(a_>hi[k])hi[k]=a_;}}
      int L[3],U[3]; for(int k=0;k<3;k++){L[k]=(int)floorf((lo[k])/bh.cell);U[k]=(int)floorf((hi[k])/bh.cell);} for(int i=L[0];i<=U[0];i++)for(int j=L[1];j<=U[1];j++)for(int k=L[2];k<=U[2];k++)hput(&bh,i,j,k,t); }
    #pragma omp parallel for schedule(dynamic,512)
    for(int i=0;i<n;i++){ const f *p=x+3*i; int c[3]; for(int k=0;k<3;k++)c[k]=(int)floorf(p[k]/bh.cell); f best=R*R; int bt=-1; f bw[3]={0};
      for(int a1=-1;a1<=1;a1++)for(int a2=-1;a2<=1;a2++)for(int a3=-1;a3<=1;a3++) for(int e=bh.head[H(c[0]+a1,c[1]+a2,c[2]+a3,bh.mask)];e>=0;e=bh.next[e]){ int t=bh.item[e]; f wq[3]; const int *q=B->tri+3*t; f d=closest(p,b1+3*q[0],b1+3*q[1],b1+3*q[2],wq); if(d<best){best=d;bt=t;memcpy(bw,wq,12);} }
      ct[i]=bt; memcpy(cb+3*i,bw,12); }
    if(P->self && fr%P->self==0){ // cloth pairs nearer than the cloth's thickness that aren't neighbours in the pattern
      hclear(&sh); for(int i=0;i<n;i++) hput(&sh,(int)floorf(x[3*i]/sh.cell),(int)floorf(x[3*i+1]/sh.cell),(int)floorf(x[3*i+2]/sh.cell),i);
      pc=0; f rr=sh.cell*sh.cell;
      for(int i=0;i<n;i++){ int c0=(int)floorf(x[3*i]/sh.cell),c1=(int)floorf(x[3*i+1]/sh.cell),c2=(int)floorf(x[3*i+2]/sh.cell);
        for(int a1=-1;a1<=1;a1++)for(int a2=-1;a2<=1;a2++)for(int a3=-1;a3<=1;a3++) for(int e=sh.head[H(c0+a1,c1+a2,c2+a3,sh.mask)];e>=0;e=sh.next[e]){ int j=sh.item[e]; if(j<=i)continue;
          f d=0; for(int k=0;k<3;k++){f q=x[3*i+k]-x[3*j+k];d+=q*q;} if(d>rr)continue; f du=C->uv[2*i]-C->uv[2*j],dv=C->uv[2*i+1]-C->uv[2*j+1]; f ud=sqrtf(du*du+dv*dv); if(ud<P->selfD*1.5f&&C->layer[i]==C->layer[j])continue;
          if(pc>=pcap){pcap*=2;pr=realloc(pr,sizeof(int)*2*pcap);pd=realloc(pd,sizeof(f)*pcap);} pr[2*pc]=i;pr[2*pc+1]=j;pd[pc]=P->selfD;pc++; } } }
    for(int s=0;s<P->sub;s++){
      f sa=(f)(s+1)/P->sub, sb=(f)s/P->sub;
      for(int i=0;i<n;i++){ if(w[i]<=0){for(int k=0;k<3;k++)xp[3*i+k]=x[3*i+k];continue;} v[3*i+1]-=P->g*h; f vv=sqrtf(dot(v+3*i,v+3*i)); f q=vv>P->maxv?P->maxv/vv:1; for(int k=0;k<3;k++){ v[3*i+k]*=q*(1-P->damp*h); xp[3*i+k]=x[3*i+k]; x[3*i+k]+=v[3*i+k]*h; } }
      // strain: the deformation gradient's columns against the pattern: |Fu| = 1, |Fv| = 1, Fu.Fv = 0
      #define STRAIN(t) { const int *q=C->tri+3*(t); const f *d=D+5*(t); f *X0=x+3*q[0],*X1=x+3*q[1],*X2=x+3*q[2]; f w0=w[q[0]],w1=w[q[1]],w2=w[q[2]]; \
        for(int c=0;c<3;c++){ f e1[3],e2[3],Fu[3],Fv[3]; for(int k=0;k<3;k++){e1[k]=X1[k]-X0[k];e2[k]=X2[k]-X0[k];Fu[k]=e1[k]*d[0]+e2[k]*d[1];Fv[k]=e1[k]*d[2]+e2[k]*d[3];} \
          f g1[3],g2[3],Cc,comp; f sc=(C->stretch[3*q[0]+c]+C->stretch[3*q[1]+c]+C->stretch[3*q[2]+c])/3; \
          if(c<2){ f *Fz=c?Fv:Fu; f a1=c?d[2]:d[0],a2=c?d[3]:d[1]; f l=sqrtf(dot(Fz,Fz))+1e-9f; Cc=l-1; comp=P->ks*sc; if(Cc<0)comp*=8; for(int k=0;k<3;k++){g1[k]=Fz[k]/l*a1;g2[k]=Fz[k]/l*a2;} } \
          else { Cc=dot(Fu,Fv); comp=P->kw*sc; for(int k=0;k<3;k++){g1[k]=Fv[k]*d[0]+Fu[k]*d[2];g2[k]=Fv[k]*d[1]+Fu[k]*d[3];} } \
          f g0[3]; for(int k=0;k<3;k++)g0[k]=-g1[k]-g2[k]; f den=w0*dot(g0,g0)+w1*dot(g1,g1)+w2*dot(g2,g2)+comp*ih2/d[4]; if(den<1e-12f)continue; f lam=-Cc/den; \
          for(int k=0;k<3;k++){X0[k]+=lam*w0*g0[k];X1[k]+=lam*w1*g1[k];X2[k]+=lam*w2*g2[k];} } }
      if(s&1) for(int t=C->nt-1;t>=0;t--) STRAIN(t) else for(int t=0;t<C->nt;t++) STRAIN(t)
      for(int b=0;b<C->nb;b++){ int i=C->bend[2*b],j=C->bend[2*b+1]; f d[3]; for(int k=0;k<3;k++)d[k]=x[3*j+k]-x[3*i+k]; f l=sqrtf(dot(d,d))+1e-9f; f ws=w[i]+w[j]; if(ws<=0)continue; f lam=(l-C->bendL[b])/(ws+C->bendK[b]*P->kb*ih2)/l; for(int k=0;k<3;k++){x[3*i+k]+=lam*w[i]*d[k];x[3*j+k]-=lam*w[j]*d[k];} }
      for(int b=0;b<C->ns;b++){ int i=C->seam[2*b],j=C->seam[2*b+1]; f d[3]; for(int k=0;k<3;k++)d[k]=x[3*j+k]-x[3*i+k]; f l=sqrtf(dot(d,d)); if(l<1e-7f)continue; f ws=w[i]+w[j]; if(ws<=0)continue; f m=l; f mx=P->seamPull*h; if(m>mx)m=mx; f lam=m/(ws+C->seamK[b]*ih2)/l; for(int k=0;k<3;k++){x[3*i+k]+=lam*w[i]*d[k];x[3*j+k]-=lam*w[j]*d[k];} }
      for(int b=0;b<C->np;b++){ int i=C->pin[b]; if(w[i]<=0)continue; const int *q=B->tri+3*C->pinT[b]; f g[3]; for(int k=0;k<3;k++){ g[k]=0; for(int c=0;c<3;c++){ f p0=b0[3*q[c]+k],p1=b1[3*q[c]+k]; g[k]+=C->pinB[3*b+c]*(p0+(p1-p0)*sa+C->pinO[b]*(bn[3*q[c]+k]+(bn1[3*q[c]+k]-bn[3*q[c]+k])*sa)); } } f al=w[i]/(w[i]+C->pinK[b]*ih2); for(int k=0;k<3;k++)x[3*i+k]+=(g[k]-x[3*i+k])*al; }
      if(P->self) for(int p=0;p<pc;p++){ int i=pr[2*p],j=pr[2*p+1]; f d[3]; for(int k=0;k<3;k++)d[k]=x[3*j+k]-x[3*i+k]; f l2=dot(d,d); if(l2>=pd[p]*pd[p]||l2<1e-14f)continue; f l=sqrtf(l2),ws=w[i]+w[j]; if(ws<=0)continue; f lam=(l-pd[p])/ws/l*0.5f; for(int k=0;k<3;k++){x[3*i+k]+=lam*w[i]*d[k];x[3*j+k]-=lam*w[j]*d[k];}
        // cloth on cloth friction
        f r[3]; for(int k=0;k<3;k++) r[k]=(x[3*i+k]-xp[3*i+k])-(x[3*j+k]-xp[3*j+k]); for(int k=0;k<3;k++){ x[3*i+k]-=r[k]*0.1f; x[3*j+k]+=r[k]*0.1f; } }
      #pragma omp parallel for schedule(static)
      for(int i=0;i<n;i++){ int t=ct[i]; if(t<0||w[i]<=0)continue; const int *q=B->tri+3*t; const f *bw=cb+3*i; f c1[3]={0},c0[3]={0},nn[3]={0};
        for(int c=0;c<3;c++)for(int k=0;k<3;k++){ f p0=b0[3*q[c]+k],p1=b1[3*q[c]+k]; c1[k]+=bw[c]*(p0+(p1-p0)*sa); c0[k]+=bw[c]*(p0+(p1-p0)*sb); nn[k]+=bw[c]*(bn[3*q[c]+k]+(bn1[3*q[c]+k]-bn[3*q[c]+k])*sa); }
        f l=sqrtf(dot(nn,nn))+1e-9f; f d=0; for(int k=0;k<3;k++){nn[k]/=l;d+=(x[3*i+k]-c1[k])*nn[k];}
        if(d<C->thick[i]&&d>-0.03f){ f dp=C->thick[i]-d; f push=dp>0.0015f?0.0015f+(dp-0.0015f)*0.2f:dp; for(int k=0;k<3;k++)x[3*i+k]+=push*nn[k];
          // Coulomb friction against the body's own motion
          f r[3],rn=0; for(int k=0;k<3;k++){r[k]=(x[3*i+k]-xp[3*i+k])-(c1[k]-c0[k]);rn+=r[k]*nn[k];} f tl=0; for(int k=0;k<3;k++){r[k]-=rn*nn[k];tl+=r[k]*r[k];} tl=sqrtf(tl)+1e-12f; f m=P->mu*push/tl; if(m>1)m=1; for(int k=0;k<3;k++)x[3*i+k]-=m*r[k]; } }
      for(int i=0;i<3*n;i++) v[i]=(x[i]-xp[i])/h;
    }
    memcpy(b0,b1,sizeof(f)*3*B->nv);
  }
  double worst=0; for(int t=0;t<C->nt;t++){ const int *q=C->tri+3*t; const f *d=D+5*t; f Fu[3]; for(int k=0;k<3;k++)Fu[k]=(x[3*q[1]+k]-x[3*q[0]+k])*d[0]+(x[3*q[2]+k]-x[3*q[0]+k])*d[1]; worst+=fabsf(sqrtf(dot(Fu,Fu))-1); }
  hfree(&bh);hfree(&sh);free(xp);free(b0);free(b1);free(bn);free(bn1);free(ct);free(cb);free(D);free(pr);free(pd); return worst/C->nt;
}
// nearest body triangle for query points: idx, bary, signed distance (along the smooth normal)
void nearest(const f *p,int n,const f *b,int nv,const int *tri,int nt,f R,int *ot,f *ob,f *od){
  f *bn=malloc(sizeof(f)*3*nv); vnormals(b,nv,tri,nt,bn); Hash bh; f cell=R<0.03f?0.03f:R; hinit(&bh,17,nt*8,cell); hclear(&bh);
  for(int t=0;t<nt;t++){ f lo[3],hi[3]; for(int k=0;k<3;k++){lo[k]=1e9;hi[k]=-1e9;for(int q=0;q<3;q++){f a=b[3*tri[3*t+q]+k];if(a<lo[k])lo[k]=a;if(a>hi[k])hi[k]=a;}} int L[3],U[3]; for(int k=0;k<3;k++){L[k]=(int)floorf(lo[k]/cell);U[k]=(int)floorf(hi[k]/cell);} for(int i=L[0];i<=U[0];i++)for(int j=L[1];j<=U[1];j++)for(int k=L[2];k<=U[2];k++)hput(&bh,i,j,k,t); }
  #pragma omp parallel for schedule(dynamic,256)
  for(int i=0;i<n;i++){ const f *q=p+3*i; int c[3]; for(int k=0;k<3;k++)c[k]=(int)floorf(q[k]/cell); f best=R*R; int bt=-1; f bw[3]={0};
    for(int a1=-1;a1<=1;a1++)for(int a2=-1;a2<=1;a2++)for(int a3=-1;a3<=1;a3++) for(int e=bh.head[H(c[0]+a1,c[1]+a2,c[2]+a3,bh.mask)];e>=0;e=bh.next[e]){ int t=bh.item[e]; f wq[3]; const int *z=tri+3*t; f d=closest(q,b+3*z[0],b+3*z[1],b+3*z[2],wq); if(d<best){best=d;bt=t;memcpy(bw,wq,12);} }
    ot[i]=bt; memcpy(ob+3*i,bw,12); od[i]=1e9; if(bt>=0){ f s=0; for(int k=0;k<3;k++){ f cpt=0,nn=0; for(int c2=0;c2<3;c2++){cpt+=bw[c2]*b[3*tri[3*bt+c2]+k];nn+=bw[c2]*bn[3*tri[3*bt+c2]+k];} s+=(q[k]-cpt)*nn; } od[i]=s<0?-sqrtf(best):sqrtf(best); } }
  hfree(&bh); free(bn);
}
// triangle and barycentrics per texel (uv in texels, y down the image); -1 where none. grow: texels past the edges filled from the nearest triangle
void raster(const f *uv,const int *tri,int nt,int W,int H_,int *ot,f *ob){
  for(int i=0;i<W*H_;i++)ot[i]=-1;
  for(int t=0;t<nt;t++){ const f *a=uv+2*tri[3*t],*b=uv+2*tri[3*t+1],*c=uv+2*tri[3*t+2]; f det=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]); if(fabsf(det)<1e-12f)continue;
    int x0=(int)floorf(fminf(a[0],fminf(b[0],c[0]))-1),x1=(int)ceilf(fmaxf(a[0],fmaxf(b[0],c[0]))+1),y0=(int)floorf(fminf(a[1],fminf(b[1],c[1]))-1),y1=(int)ceilf(fmaxf(a[1],fmaxf(b[1],c[1]))+1);
    if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=W)x1=W-1;if(y1>=H_)y1=H_-1;
    for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){ f px=x+.5f,py=y+.5f; f w1=((px-a[0])*(c[1]-a[1])-(py-a[1])*(c[0]-a[0]))/det,w2=((b[0]-a[0])*(py-a[1])-(b[1]-a[1])*(px-a[0]))/det,w0=1-w1-w2; const f e=-1e-4f; if(w0<e||w1<e||w2<e)continue; int i=y*W+x; ot[i]=t;ob[3*i]=w0;ob[3*i+1]=w1;ob[3*i+2]=w2; } }
}
// how far each ray goes before it meets a triangle (R where none)
void rays(const f *o,const f *d,int n,const f *v,const int *tri,int nt,f R,f *out){
  #pragma omp parallel for schedule(dynamic,64)
  for(int i=0;i<n;i++){ const f *p=o+3*i,*q=d+3*i; f best=R; for(int t=0;t<nt;t++){ const f *a=v+3*tri[3*t],*b=v+3*tri[3*t+1],*c=v+3*tri[3*t+2]; f e1[3],e2[3],h[3],s[3],k[3]; for(int j=0;j<3;j++){e1[j]=b[j]-a[j];e2[j]=c[j]-a[j];s[j]=p[j]-a[j];}
      h[0]=q[1]*e2[2]-q[2]*e2[1];h[1]=q[2]*e2[0]-q[0]*e2[2];h[2]=q[0]*e2[1]-q[1]*e2[0]; f det=dot(e1,h); if(fabsf(det)<1e-12f)continue; f id=1/det,u=dot(s,h)*id; if(u<0||u>1)continue; k[0]=s[1]*e1[2]-s[2]*e1[1];k[1]=s[2]*e1[0]-s[0]*e1[2];k[2]=s[0]*e1[1]-s[1]*e1[0]; f w=dot(q,k)*id; if(w<0||u+w>1)continue; f z=dot(e2,k)*id; if(z>1e-4f&&z<best)best=z; } out[i]=best; }
}

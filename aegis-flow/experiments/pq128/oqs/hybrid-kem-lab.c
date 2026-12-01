/* Experimental two-family KEM laboratory; not a network protocol. */
#include <oqs/oqs.h>
#include <oqs/sha3.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/resource.h>
typedef struct { OQS_KEM *k; uint8_t *pk,*sk,*ct; uint8_t ss[32], opened[32]; } part;
static void clear(part *p) {
 if(p->k){ OQS_MEM_secure_free(p->sk,p->k->length_secret_key); free(p->pk); free(p->ct); OQS_KEM_free(p->k); }
 OQS_MEM_cleanse(p,sizeof(*p));
}
static int init(part *p,const char *id) {
 p->k=OQS_KEM_new(id);
 if(!p->k || p->k->length_shared_secret!=32 || p->k->claimed_nist_level!=5) return 0;
 p->pk=malloc(p->k->length_public_key); p->sk=malloc(p->k->length_secret_key); p->ct=malloc(p->k->length_ciphertext);
 return p->pk && p->sk && p->ct && OQS_KEM_keypair(p->k,p->pk,p->sk)==OQS_SUCCESS &&
 OQS_KEM_encaps(p->k,p->ct,p->ss,p->pk)==OQS_SUCCESS &&
 OQS_KEM_decaps(p->k,p->opened,p->ct,p->sk)==OQS_SUCCESS && !memcmp(p->ss,p->opened,32);
}
static int combine(const part *a,const part *b,const uint8_t *sa,const uint8_t *sb,uint8_t out[32]) {
 /* Fixed suite and ordered, length-delimited public transcript; no fallback. */
 static const uint8_t domain[]="AEGIS-RESEARCH-HYBRID-KEM-V1:ML-KEM-1024+HQC-5:SHAKE256";
 if(!a || !b || !sa || !sb || !a->k || !b->k) return 0;
 OQS_SHA3_shake256_inc_ctx ctx;
 OQS_SHA3_shake256_inc_init(&ctx);
 OQS_SHA3_shake256_inc_absorb(&ctx,domain,sizeof(domain));
 OQS_SHA3_shake256_inc_absorb(&ctx,sa,32); OQS_SHA3_shake256_inc_absorb(&ctx,sb,32);
 const part *ps[]={a,b};
 for(size_t i=0;i<2;i++){
   const part *p=ps[i]; const uint8_t *fields[]={p->pk,p->ct};
   size_t lens[]={p->k->length_public_key,p->k->length_ciphertext};
   for(size_t j=0;j<2;j++){ if(!fields[j] || lens[j]>UINT32_MAX){OQS_SHA3_shake256_inc_ctx_release(&ctx);return 0;}
    uint32_t n=(uint32_t)lens[j]; uint8_t len[]={n>>24,n>>16,n>>8,n};
    OQS_SHA3_shake256_inc_absorb(&ctx,len,4); OQS_SHA3_shake256_inc_absorb(&ctx,fields[j],lens[j]); }
 }
 OQS_SHA3_shake256_inc_finalize(&ctx); OQS_SHA3_shake256_inc_squeeze(out,32,&ctx); OQS_SHA3_shake256_inc_ctx_release(&ctx); return 1;
}
int main(void){
 const struct rlimit lim={0,0}; if(setrlimit(RLIMIT_CORE,&lim)!=0)return 1;
 part a={0},b={0}; uint8_t key[32]={0},other[32]={0},changed[32]={0}; int ok=0;
 OQS_init();
 if(OQS_randombytes_switch_algorithm(OQS_RAND_alg_system)!=OQS_SUCCESS)goto end;
 if(!init(&a,"ML-KEM-1024") || !init(&b,"HQC-5"))goto end;
 if(!combine(&a,&b,a.ss,b.ss,key)||!combine(&a,&b,a.opened,b.opened,other)||memcmp(key,other,32))goto end;
 if(combine(&a,&b,a.ss,NULL,other)||combine(&a,&b,NULL,b.ss,other))goto end;
 part *ps[]={&a,&b};
 for(size_t i=0;i<2;i++){
  part *p=ps[i]; p->ct[0]^=1;
  if(OQS_KEM_decaps(p->k,changed,p->ct,p->sk)!=OQS_SUCCESS)goto end;
  if(!combine(&a,&b,i==0?changed:a.ss,i==1?changed:b.ss,other)||!memcmp(key,other,32))goto end;
  p->ct[0]^=1;
  p->pk[0]^=1;
  if(!combine(&a,&b,a.ss,b.ss,other)||!memcmp(key,other,32))goto end;
  p->pk[0]^=1;
  p->ss[0]^=1;
  if(!combine(&a,&b,a.ss,b.ss,other)||!memcmp(key,other,32))goto end;
  p->ss[0]^=1;
 }
 ok=1;
 end: clear(&a);clear(&b);OQS_MEM_cleanse(key,32);OQS_MEM_cleanse(other,32);OQS_MEM_cleanse(changed,32);OQS_destroy();
 if(ok)puts("{\"hybrid_kem_lab_passed\":true,\"production_ready\":false,\"pq128_demonstrated\":false}");
 return ok?0:1;
}

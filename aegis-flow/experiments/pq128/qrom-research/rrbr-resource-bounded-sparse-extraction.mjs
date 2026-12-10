function req(v,e){if(!v)throw Error(e);}
function lg(x){req(x>0n,"POS");return x===1n?0n:BigInt((x-1n).toString(2).length);}
function support(N,K,d){req(N>K+d&&K>=0n&&d>=0n,"SHAPE");return N-K-d;}
function frontier(N,A,R){req(N>=8n&&(N&(N-1n))===0n&&A>=0n&&R>=0n,"SHAPE");let gates=0n,stages=0n;for(let w=8n;w<=N;w*=2n){if(!R&&!A)continue;let h=lg(R+A*w),M=1n<<h,C=M*h*(h+1n)/4n;gates+=64n*(2n*C*32n*4096n+M*128n*4096n);stages++;}return {gates,stages};}
function maxRecords(N,A,reserve){let lo=0n,hi=1n<<128n;req(frontier(N,A,lo).gates<=reserve,"BASE");while(hi-lo>1n){let m=(hi+lo)/2n;if(frontier(N,A,m).gates<=reserve)lo=m;else hi=m;}return lo;}
function walk(cap,depth,D){let out=[],visits=0,stack=cap.map((d,i)=>[d,i*2**depth,depth]).reverse();while(stack.length){let [d,i,h]=stack.pop();visits++;let e=D.get(d);if(!e||e.kind!==(h?"node":"leaf"))continue;if(!h){if(e.a||e.b)out.push([i,e.a,e.b]);continue;}stack.push([e.right,i+2**(h-1),h-1],[e.left,i,h-1]);}return {out,visits};}
function row(cap,depth,D,i){let d=cap[Math.floor(i/2**depth)];for(let h=depth;h>=0;h--){let e=D.get(d);if(!e||e.kind!==(h?"node":"leaf"))return [0,0];if(!h)return [e.a,e.b];d=(i>>>(h-1))&1?e.right:e.left;}throw Error("UNREACHABLE");}
export {support,frontier,maxRecords,walk,row};

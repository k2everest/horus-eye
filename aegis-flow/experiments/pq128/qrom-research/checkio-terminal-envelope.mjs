// Research-only exact worst-case terminal hash count for same-height binary
// WiredAir. Counts a clean functional lift, not quantum extraction/restoration.
export function terminalCheckIoEnvelope({height,finalHeight=3,capHeight=3,inputBatches=5,querySlots}) {
  for (const v of [height,finalHeight,capHeight,inputBatches,querySlots])
    if (!Number.isSafeInteger(v)||v<0) throw new TypeError('INVALID_TERMINAL_GEOMETRY');
  if (height>52||finalHeight>height||capHeight>finalHeight||inputBatches===0)
    throw new RangeError('UNSUPPORTED_SAME_HEIGHT_GEOMETRY');
  const q=BigInt(querySlots);
  const batches=BigInt(inputBatches);
  let hashes=0n;
  for(let l=capHeight;l<=height;l++){
    const occupied=q<(1n<<BigInt(l))?q:(1n<<BigInt(l));
    const foldBatches=BigInt(height-Math.max(l,finalHeight));
    hashes+=(batches+foldBatches)*occupied;
  }
  return Object.freeze({hashes,cleanLiftCalls:2n*hashes,liftAndEraseCalls:4n*hashes,
    liftEraseAndForwardCheckCalls:5n*hashes,extractionCalls:null,restorationCalls:null,pq128Demonstrated:false});
}

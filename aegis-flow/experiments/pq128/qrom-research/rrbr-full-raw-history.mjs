// Reference geometry only; actual native plans require verifier-derived checks.
function req(x,e){if(!x)throw Error(e);}
function plan(folds){req(Number.isInteger(folds)&&folds>=1&&folds<=24,"FOLDS");let sizes=[64,32,32,32,...Array(folds).fill(32),320];return {rounds:sizes.length,blocks:sizes.reduce((a,b)=>a+b,0),bytes:sizes.reduce((a,b)=>a+b*64+13,0),sizes};}
export {plan};

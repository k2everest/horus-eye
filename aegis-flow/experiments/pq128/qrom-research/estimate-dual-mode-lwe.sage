# Run in an installed, version-pinned lattice-estimator Sage environment.
# No results bundled: Sage/estimator not available in author runtime.
# Exact noise CBD_B = sum of B uniform bits minus B uniform bits.
from estimator import LWE, ND, RC
profiles = [("binary_baseline", 2048, 16777216, 114832, 32), ("digit_B32", 2048, 4294967296, 13907, 32), ("smallest_unfiltered", 2048, 2147483648, 12351, 8)]
for name,n,q,m,B in profiles:
    p=LWE.Parameters(n=n,q=q,m=m,Xs=ND.UniformMod(q),Xe=ND.CenteredBinomial(B),tag=name)
    print(name,p,flush=True)
    for model in [RC.BDGL16, RC.MATZOV]:
        print(model,flush=True)
        print(LWE.estimate(p,red_cost_model=model,catch_exceptions=False,jobs=1),flush=True)
# Check exact distribution convention and pinned API before execution.
# These classical/heuristic cost models alone do not give quantum advantage.

#include <mpi.h>
#include <stdio.h>
#include <stdlib.h>
#ifndef COMPUTE_NAME
#define COMPUTE_NAME tuned_c_t00
#endif
void COMPUTE_NAME(int m0, int k0, float *input_distributed,
                  float *weights_distributed, float *output_distributed)
{
    int rid; MPI_Comm_rank(MPI_COMM_WORLD, &rid);
    if (rid != 0) return;
    int mid = k0 / 2;
    for (int i = 0; i < m0; ++i) {
        float res = 0.0f;
        for (int p = 0; p < mid; ++p) {
            res += input_distributed[(p + i) % m0] * weights_distributed[p];
        }
        for (int p = mid; p < k0; ++p) {
            res += input_distributed[(p + i) % m0] * weights_distributed[p];
        }
        output_distributed[i] = res;
    }
}

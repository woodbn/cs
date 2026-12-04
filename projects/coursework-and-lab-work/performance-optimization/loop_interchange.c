#include <mpi.h>
#include <stdio.h>
#include <stdlib.h>
#ifndef COMPUTE_NAME
#define COMPUTE_NAME tuned_c_t01
#endif
static inline void zero_v(float *y, int n) { for (int i = 0; i < n; ++i) y[i] = 0.0f; }
void COMPUTE_NAME(int m0, int k0, float *input_distributed,
                  float *weights_distributed, float *output_distributed)
{
    int rid; MPI_Comm_rank(MPI_COMM_WORLD, &rid);
    if (rid != 0) return;
    int mid = k0 / 2;
    zero_v(output_distributed, m0);
    /* pass 1: first half of k */
    for (int p = 0; p < mid; ++p) {
        for (int i = 0; i < m0; ++i) {
            output_distributed[i] += input_distributed[(p + i) % m0] * weights_distributed[p];
        }
    }
    /* pass 2: second half of k */
    for (int p = mid; p < k0; ++p) {
        for (int i = 0; i < m0; ++i) {
            output_distributed[i] += input_distributed[(p + i) % m0] * weights_distributed[p];
        }
    }
}

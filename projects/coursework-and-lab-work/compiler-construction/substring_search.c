#include <stdio.h>
#include <string.h>

int hasahh(const char* filename);

int hasahh(const char* filename) {
    if (!filename) {
        fprintf(stderr, "Filename is NULL\n");
        return -1;
    }
    FILE *f = fopen(filename, "r");
    if (!f) {
        perror("Failed to open file");
        return -1;
    }
    int count = 0;
    char* target = "ahh";
    int targetLen = strlen(target);
    int matchIndex = 0;
    char c;
    // Read file character by character
    while ((c = getc(f)) != EOF) {
        if (c == target[matchIndex]) {
            matchIndex++;
            if (matchIndex == targetLen) {
                count++;
                matchIndex = 0; // Reset match index after finding the substring
            }
        } else {
            // If mismatch, reset match index
            matchIndex = (c == target[0]) ? 1 : 0;
        }
    }
    fclose(f);
    printf("%d", count);
    return count;
}

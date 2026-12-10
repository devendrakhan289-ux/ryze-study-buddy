export const SAMPLE_LECTURE = {
  title: "CS 301 — Virtual Memory, Paging & TLB Architecture",
  text: `CS 301 Operating Systems — Chapter 4 Lecture Notes: Virtual Memory & Page Replacement

1. Motivation for Virtual Memory
Virtual memory abstracts physical RAM into an idealized, contiguous logical address space for each process. This provides three major guarantees:
- Process Isolation: No user process can read or overwrite another process's physical frames unless explicitly shared.
- Demand Paging: Only active pages need to reside in RAM; cold pages stay on SSD/disk swap until referenced.
- Simplified Linking: Compilers emit virtual addresses starting from standard offsets without knowing physical memory layout at compile time.

2. Paging and Address Translation
Virtual addresses are split into two parts: a Virtual Page Number (VPN) and a Page Offset.
For a 4 KB page size (2^12 bytes), the lowest 12 bits represent the offset within the page, while the upper bits select an entry in the Page Table.
Each Page Table Entry (PTE) stores:
- Physical Frame Number (PFN)
- Valid/Present bit (1 if resident in RAM, 0 if on disk or unallocated)
- Dirty bit (1 if modified since loaded from disk, requiring write-back upon eviction)
- Reference/Accessed bit (set by hardware MMU on read/write, used by replacement policies)
- Permission bits (Read, Write, Execute, User/Supervisor)

Because flat single-level page tables for 64-bit address spaces would consume gigabytes per process, modern architectures (such as x86-64 and ARM64) use Multi-Level Page Tables (typically 4 levels). Unallocated regions of virtual memory omit entire sub-tables, drastically reducing memory overhead.

3. Translation Lookaside Buffer (TLB)
Walking a 4-level page table in RAM requires 4 extra memory accesses before fetching the actual program data. To eliminate this bottleneck, the Memory Management Unit (MMU) includes a small, associative hardware cache called the Translation Lookaside Buffer (TLB).
- TLB Hit: PFN is returned in ~1 CPU cycle; total memory access takes roughly 1 RAM access.
- TLB Miss: Hardware (or OS) walks the multi-level page table in RAM, inserts the mapping into the TLB, and retries the instruction.
- Effective Access Time (EAT) Formula:
  EAT = h * (T_tlb + T_mem) + (1 - h) * (T_tlb + (L + 1) * T_mem)
  where h is the TLB hit ratio, T_tlb is TLB lookup time, T_mem is main memory access latency, and L is the number of page-table levels.
- Context Switch Handling: Either flush non-global TLB entries on context switch, or tag entries with an Address Space Identifier (ASID / PCID) to avoid cold-cache penalties.

4. Page Fault Lifecycle
When a CPU instruction references a virtual address whose PTE Valid bit is 0:
1) The MMU raises a synchronous Page Fault Trap into the kernel.
2) If the virtual address lies outside valid memory segments (e.g., null pointer dereference), the kernel sends SIGSEGV to terminate the process.
3) Otherwise, it is a major page fault: the kernel allocates a free physical frame (evicting a victim frame if RAM is full), schedules disk I/O to load the page, blocks the faulting thread, and updates the PTE Valid bit to 1 once I/O completes.
4) The faulting instruction restarts transparently.

5. Page Replacement Algorithms
When physical memory is full, the OS selects a victim frame to minimize future page faults:
- Belady's Optimal (OPT): Evicts the page that will not be used for the longest time in the future. Impossible to implement online, but serves as a theoretical lower bound for fault rate comparisons.
- FIFO (First-In, First-Out): Evicts the oldest loaded page. Suffers from Belady's Anomaly—giving a process more physical frames can paradoxically increase page faults!
- LRU (Least Recently Used): Evicts the page unused for the longest past duration, exploiting temporal locality. Exact LRU is too costly to update on every memory reference in hardware.
- Clock (Second-Chance) Policy: Arranges frames in a circular buffer with a sweeping hand. If the inspected frame has Reference bit = 1, the OS clears it to 0 and advances; if Reference bit = 0, that frame is evicted. Approximates LRU efficiently with minimal hardware support.

6. Thrashing and Working Set Model
Thrashing occurs when the sum of active processes' working sets exceeds total physical RAM. Processes spend more time waiting on swap I/O than executing CPU instructions, causing CPU utilization to plummet. Peter Denning's Working Set Model tracks pages referenced within a sliding window Delta; if aggregate working sets exceed available frames, the OS must suspend or swap out whole processes rather than letting all processes thrash simultaneously.`,
};

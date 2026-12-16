# Explore filters test under load (#284)

1. Reproduce: stall the jest process for 1.5 s and watch `findByRole` give up at 1000 ms.
2. Test first: a table row whose options request blocks the event loop for 1.5 s; it fails today.
3. Fix: wait on fake time, not the wall clock, so a stall cannot expire a wait.
4. Measure the full client suite five times before and after, and the stall sweep.
5. Delete this plan.

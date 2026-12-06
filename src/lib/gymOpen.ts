/** Extra instructions when opening the Gym screen from elsewhere. */
export interface GymOpen {
  /** Select this exercise row when the screen opens. */
  exerciseId?: string
  /** Start (or continue) this routine. */
  routineId?: string
}

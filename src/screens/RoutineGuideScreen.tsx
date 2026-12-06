/** A dedicated page explaining how to create a routine, step by step. */
export default function RoutineGuideScreen({ onBack, onCreate }: { onBack: () => void; onCreate?: () => void }) {
  return (
    <section className="gym guide-screen" aria-label="How to create a routine">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>How to create a routine</h1>
      <p className="muted">A plan is your weeks of training: a few days, each with its own exercises. Make it once, then start any day with one tap.</p>

      <section className="card">
        <h2>Step by step</h2>
        <ol>
          <li>
            <strong>Open Routines.</strong> Go to More, then Routines, and tap Create a plan. (In Gym mode, Save as routine turns a workout you just did into one day.)
          </li>
          <li>
            <strong>Name your plan.</strong> For example &quot;Summer plan&quot;. Then choose how many weeks it runs and how many days you train each week.
          </li>
          <li>
            <strong>Pick each day.</strong> Choose Push, Pull, Legs, Upper body, Lower body, Full body, Cardio or Other for every day of the week.
          </li>
          <li>
            <strong>Add exercises to each day.</strong> Search by name (for example &quot;bench&quot;) and tap Add. If an exercise is missing, tap Can&apos;t find it? Add your own exercise.
          </li>
          <li>
            <strong>Set sets and reps.</strong> For each exercise enter the sets and the minimum and maximum reps (for cardio, minutes). Use Up and Down to reorder and Remove to delete.
          </li>
          <li>
            <strong>Go through each day.</strong> Tap Next to move to the next day. On the last day tap Save plan.
          </li>
          <li>
            <strong>Start training.</strong> Your plan becomes the active program and its days are listed in Gym mode and on Today.
          </li>
        </ol>
      </section>

      <section className="card">
        <h2>Example: Push day</h2>
        <ul>
          <li>Name: Push day. Day type: Push.</li>
          <li>Flat barbell bench press: 3 sets of 6 to 8 reps</li>
          <li>Dumbbell overhead press: 3 sets of 8 to 10 reps</li>
          <li>Rope pushdown: 3 sets of 10 to 12 reps</li>
        </ul>
      </section>

      <section className="card">
        <h2>Using your routine</h2>
        <ul>
          <li>Tap Start next to a routine, here, on Today or in Gym mode.</li>
          <li>Tap Log next to an exercise, enter weight and reps, and tap Add set. The list shows how many sets you have done.</li>
          <li>When you are done, tap Finish workout to see your time, volume and new records.</li>
          <li>Edit a routine any time with Edit. Your logged workouts are not changed.</li>
        </ul>
      </section>

      <section className="card">
        <h2>Want a ready-made plan?</h2>
        <p>Under Templates on the Routines page, tap Add to my routines to copy a plan and edit it, or Start as a program to follow it for 8 weeks.</p>
      </section>

      {onCreate && (
        <button type="button" className="primary" onClick={onCreate}>
          Create a plan now
        </button>
      )}
    </section>
  )
}

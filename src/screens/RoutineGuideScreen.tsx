/** A dedicated page explaining how to create a routine, step by step. */
export default function RoutineGuideScreen({ onBack, onCreate }: { onBack: () => void; onCreate?: () => void }) {
  return (
    <section className="gym guide-screen" aria-label="How to create a routine">
      <button type="button" onClick={onBack}>
        Back
      </button>
      <h1>How to create a routine</h1>
      <p className="muted">A routine is a saved workout. Make it once, then start it any day with one tap.</p>

      <section className="card">
        <h2>Step by step</h2>
        <ol>
          <li>
            <strong>Open Routines.</strong> Go to More, then Routines. You can also tap Save as routine in Gym mode to turn a workout you just did into a routine.
          </li>
          <li>
            <strong>Tap Create a routine.</strong> A new, empty routine opens.
          </li>
          <li>
            <strong>Name it.</strong> Use something you will recognise, such as &quot;Push day&quot; or &quot;Home workout&quot;.
          </li>
          <li>
            <strong>Pick a day type.</strong> Choose Push, Pull, Legs, Upper body, Lower body, Full body, Cardio or Other. The exercise suggestions then match that day.
          </li>
          <li>
            <strong>Add exercises.</strong> Type a name in Add exercise (for example &quot;bench&quot;) and tap Add next to the exercise you want. Repeat for each exercise.
          </li>
          <li>
            <strong>Set sets and reps.</strong> For each exercise, enter the number of sets and the minimum and maximum reps (for example 3 sets of 8 to 12).
          </li>
          <li>
            <strong>Put them in order.</strong> Use Up and Down to move an exercise. Use Remove to delete one.
          </li>
          <li>
            <strong>Tap Save routine.</strong> It now appears under My routines and in Gym mode.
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
          <li>Tap Start next to a routine, here, on Today (Next up) or in Gym mode.</li>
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
          Create a routine now
        </button>
      )}
    </section>
  )
}

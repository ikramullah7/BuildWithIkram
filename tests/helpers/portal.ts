import { database } from "./local";
export async function portalFixture() {
  const db = database();
  await db.connect();
  let course = "",
    title = "";
  try {
    await db.query("begin");
    await db.query(
      "select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true)",
    );
    course = (
      await db.query(
        'select public.admin_save_course(\'{"title":"Portal browser fixture","description":"Synthetic learner test course"}\') id',
      )
    ).rows[0].id;
    title = (
      await db.query("select public.admin_title_save($1) id", [
        {
          course_id: course,
          title: "Portal browser title",
          youtube_url: "https://youtu.be/abcdefghijk",
          questions: Array.from({ length: 7 }, (_, i) => ({
            prompt: `Question ${i + 1}`,
            options: ["First", "Second", "Third"],
            correct_index: 0,
            ...(i === 1 ? { correct_indices: [0, 2] } : {}),
            explanation: `Explanation ${i + 1}`,
          })),
          challenges: Array.from({ length: 4 }, (_, i) => ({
            title: `Challenge ${i + 1}`,
            instructions: `Instructions ${i + 1}`,
            expected_outcomes: `Outcome ${i + 1}`,
            solution: `Solution ${i + 1}`,
          })),
        },
      ])
    ).rows[0].id;
    await db.query("select public.admin_title_publish($1,true)", [title]);
    await db.query("select public.admin_portal_publish($1,true)", [course]);
    await db.query("commit");
  } catch (e) {
    await db.query("rollback");
    await db.end();
    throw e;
  }
  return {
    db,
    course,
    title,
    async cleanup() {
      for (const table of [
        "portal_attempts",
        "portal_assignments",
        "portal_visits",
        "portal_starts",
      ])
        await db.query(
          `delete from learning_private.${table} where course_id=$1`,
          [course],
        );
      await db.query("select learning_private.remove_course_content($1)", [
        course,
      ]);
      await db.end();
    },
  };
}

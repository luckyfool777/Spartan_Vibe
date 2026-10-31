# Spartan Vibe UI Design: Presenter Script

The presenter assignments below match the PowerPoint speaker notes.

## Slide 1: Jingfu

Good morning. We are presenting Spartan Vibe, our UI design for an SJSU campus community platform. The product brings campus discussions, polls, and ratings into one student-focused experience. Today we will show the main user flow and ask the class for feedback before we connect the prototype to a real backend.

## Slide 2: Jingfu

Our presentation follows one connected journey, and every team member will present. I will introduce the product goal and navigation. Hoang will show sign-in and discovery. Skye will demonstrate voting and poll creation. Meron will close with communities, the profile experience, and the questions where we want class feedback.

## Slide 3: Jingfu

Spartan Vibe focuses on tasks students already perform across many separate channels. They ask campus questions, compare options, and look for topics connected to their interests. Our main journey starts with active interest selection, moves into a combined campus feed, then lets the student participate in a poll and review the updated results.

## Slide 4: Hoang

We simplified the entry screen to one Spartan ID Pass form. The earlier quick account selector created too many choices and looked like part of the final product, so we removed it. The current prototype still uses demo accounts, and the screen says clearly that it is not connected to SJSU authentication. This keeps the UI honest while showing the intended sign-in experience.

## Slide 5: Hoang

After sign-in, students arrive at the main feed. The horizontal chips filter campus categories such as Parking or Academics. The second row changes the feed order. We keep Category and Content Type separate. Parking tells us the subject, while Discussion, Poll, or Rating tells us how students participate. This distinction will also support search and rankings later.

## Slide 6: Skye

The polling flow separates choosing an option from submitting it. After a student votes, the UI reveals percentages and vote totals. The selected choice remains visually clear. Our current interaction also supports changing a vote. When the student changes options, the previous choice loses one vote and the new choice gains one, so the total number of voters does not increase.

## Slide 7: Skye

Students can create a poll from the center action button. They first select a campus category, then write the question and add between two and six choices. The optional body can explain the context. Before publishing, the interface checks that the question exists and that at least two choices are complete. The published poll then uses the same card and result design shown on the previous slide.

## Slide 8: Meron

The SJSU Hub lets students actively choose their interests. Joined categories will become one input to the recommendation feed. We do not plan to infer interests from browsing history. Students can always explore campus-wide popular content, so joining a category improves relevance without creating a closed feed.

## Slide 9: Meron

The profile provides a personal view of participation. Students can see their joined categories and saved posts in one place. The prototype also shows several demo users for testing, but the final version will show only the signed-in account. Profile editing, interest settings, sign-out, and password recovery will use this same area.

## Slide 10: Meron

We want feedback on three specific areas. First, can students find the main tasks without explanation? Second, does the UI clearly separate campus categories from Discussion, Poll, and Rating content types? Third, what information should a poll show before and after a vote? We will use this feedback to refine the UI before we connect real accounts and multi-user data. Thank you. We are ready for questions.

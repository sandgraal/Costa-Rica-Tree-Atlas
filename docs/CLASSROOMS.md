# Virtual classrooms

A teacher creates a classroom at `/education/classroom` and shares its
six-character code. Students join on their own devices, and the teacher sees
their lessons, points and badges. There are no accounts.

## What is stored

Students are children, so the rule is: **nothing a student types is stored.**

| Stored                                                             | Not stored                                     |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| Classroom name (written by the teacher), code, creation and expiry | Student or teacher names, emails, accounts     |
| Nickname: an animal from a fixed list plus a number                | IP addresses or device details in these tables |
| Completed lessons, badges, points, join date, last activity        | Answers, or anything typed in a lesson         |
| SHA-256 hashes of the teacher's key and the students' tokens       | The keys themselves                            |

Do not add a free-text field for students. The teacher notes on paper who has
which nickname.

## Who can do what

The key goes in the `Authorization: Bearer` header. The code alone lets someone
join, but not read the list.

| Action               | Teacher key | Student token |
| -------------------- | ----------- | ------------- |
| Read the class list  | yes         | yes           |
| Save progress        | no          | own only      |
| Remove a student     | yes         | own only      |
| Delete the classroom | yes         | no            |

A lost teacher key cannot be recovered, because only its hash is stored.

## How long it lasts

Each use moves the expiry to 180 days ahead. An expired classroom stops working
at once, and its rows are deleted the next time anyone creates a classroom
(there is no scheduled job).

## Setup

The tables come from `prisma/migrations/20270102000000_add_classrooms`. Apply it
with `npx prisma migrate deploy` (see [DATABASE.md](DATABASE.md)). Until then
the API answers 503 and the page says classrooms are not available.

## Known limits

- Progress is sent by the student's browser, so it can be faked. It is a game
  table, not a grade.
- Lesson progress belongs to the browser. Two students sharing one browser
  share their progress.
- Up to 60 students per classroom.

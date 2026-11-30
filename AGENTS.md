# AGENTS.md

## Technology Stack used in this project

### Frontend

- `pnpm` is the package manager it's using.
- `Node.JS` is the JS runtime runtime environment.
- `vite + react.js + typescript + tailwind` for the main UI building.
- Dependencies used are:-
  - @radix-ui/react-avatar@1.3.1
  - @radix-ui/react-dialog@1.3.1
  - @radix-ui/react-dropdown-menu@2.2.1
  - @radix-ui/react-label@2.1.17
  - @radix-ui/react-progress@1.2.1
  - @radix-ui/react-scroll-area@1.4.0
  - @radix-ui/react-select@2.4.1
  - @radix-ui/react-separator@1.2.0
  - @radix-ui/react-slot@1.5.0
  - @radix-ui/react-tabs@1.2.1
  - @radix-ui/react-tooltip@1.4.1
  - clsx@2.1.1
  - lucide-react@0.453.0
  - react@18.3.1
  - react-dom@18.3.1
  - react-router-dom@6.30.6
  - tailwind-merge@3.7.0
- Dev Dependencies used are:-
  - @types/react@18.3.31
  - @types/react-dom@18.3.7
  - @vitejs/plugin-react-swc@3.11.0
  - autoprefixer@10.6.2
  - postcss@8.5.32
  - tailwindcss@3.4.19
  - typescript@5.9.3
  - vite@5.4.21


### Backend

- `Node.JS` is being used for backend langauge.
- `pnpm` is the package manager also in backend.
- Dependencies used:-
  - @fastify/cors@9.0.1
  - @fastify/jwt@8.0.1
  - @prisma/client@5.22.0
  - bcryptjs@2.4.3
  - dotenv@16.6.1
  - fastify@4.29.1
  - zod@3.25.76
- Dev Dependencies used:-
  - @types/bcryptjs@2.4.6
  - @types/node@20.19.43
  - prisma@5.22.0
  - tsx@4.23.15
  - typescript@5.9.3

### Database
- `PostgreSQL` is used for storing the data.
- `prisma` ORM is used for connection between backend and DB.


## Deployment Status

This project is already deplyed in 3 separate components that communicates together to make the full app.

- Frontend: Vercel (Link: https://skillswap-rosy-ten.vercel.app/)
- Backend: Render (Link: https://skillswap-backend-caio.onrender.com)
- DataBase: Neon (DB connection string without passwd: postgresql://neondb_owner:<passwd>@ep-twilight-lake-azlqfbhv-pooler.c-3.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require)

## Main Usecase

This app let's a student to use his/her college email ID to create an account and then he/she can fill her/her details like their name, couse, semester, roll no., etc but the main fields are these two:-

- What they can teach?
- What they want to learn?

So, this creates several profiles in which people know something that they can teach and in return they will be taugh what they want to learn... So, in simple terms this service is only for a particular college's students for their skills exchange that's why it's called, "Skill Swap". The matching happnes on the basis of how well the 2 people match with each other on the basis of the stuff they can teach and the stuff they want to be taught, if that is matching then the match will be higher and if no or less matching then the changes will be less and the most matching people will be shown the highest match, then they can contact each other throught their college email IDs that they used while account formation. But first they need to accept/send the reaquest of each other after the match.

## Tasks to be done currently

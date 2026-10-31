import { Phalanx, Post, UserProfile } from '../types';

export interface DefinedUser {
  username: string;
  displayName: string;
  initial: string;
  rank: string;
  bio: string;
  gloryKarma: number;
}

export const SJSU_USERS: DefinedUser[] = [
  {
    username: 'skye',
    displayName: 'Skye',
    initial: 'S',
    rank: 'Senior Spartan • Dean\'s List',
    bio: 'Software Engineering senior • MLK Library 8th floor regular',
    gloryKarma: 3840,
  },
  {
    username: 'hoang',
    displayName: 'Hoang',
    initial: 'H',
    rank: 'Junior Spartan',
    bio: 'Business Admin junior • South Garage commuter veteran',
    gloryKarma: 2450,
  },
  {
    username: 'jingfu',
    displayName: 'Jingfu',
    initial: 'J',
    rank: 'Graduate Spartan',
    bio: 'Computer Science grad student • Silicon Valley researcher',
    gloryKarma: 4120,
  },
  {
    username: 'meron',
    displayName: 'Meron',
    initial: 'M',
    rank: 'Sophomore Spartan',
    bio: 'Design major • Campus photographer & Philz coffee enthusiast',
    gloryKarma: 1890,
  },
];

export const INITIAL_USER: UserProfile = {
  username: 'skye',
  displayName: 'Skye',
  avatar: 'S',
  rank: 'Senior Spartan • Dean\'s List',
  rankLevel: 4,
  gloryKarma: 3840,
  shieldCount: 185,
  joinedPhalanxes: ['sjsu_campus', 'sjsu_parking', 'sjsu_academics', 'sjsu_housing_food'],
  savedPostIds: ['post-2', 'post-6'],
};

export const INITIAL_PHALANXES: Phalanx[] = [
  {
    id: 'sjsu_campus',
    slug: 'sjsu_campus',
    name: 's/SJSU_Campus',
    tagline: 'Tower Hall, 7th St & MLK Library',
    description: 'The heartbeat of San Jose State University. Discussions on campus life, Tower Lawn gatherings, study sanctuaries, and downtown San Jose.',
    icon: '🏛️',
    bannerGradient: 'from-[#0055a2] via-[#006bd1] to-[#e5a823]',
    memberCount: 36400,
    activeNow: 1180,
    rules: [
      'Keep discussions respectful and supportive of fellow Spartans.',
      'Help lost freshmen find Clark Hall and Washington Square.',
      'No spamming commercial promo codes.',
      'Celebrate SJSU achievements in Blue & Gold!'
    ]
  },
  {
    id: 'sjsu_parking',
    slug: 'sjsu_parking',
    name: 's/SJSU_Parking',
    tagline: 'Garages, Permits, VTA & Commuter Alerts',
    description: 'Real-time South, North, and West garage updates, permit pricing, Park & Ride shuttles, and commuter survival tips.',
    icon: '🚗',
    bannerGradient: 'from-[#0055a2] via-[#e5a823] to-[#ffd066]',
    memberCount: 32100,
    activeNow: 1450,
    rules: [
      'Share honest, real-time garage spot availability.',
      'No aggressive driving or stalking people walking to their cars.',
      'Help each other find spots peacefully.'
    ]
  },
  {
    id: 'sjsu_academics',
    slug: 'sjsu_academics',
    name: 's/SJSU_Academics',
    tagline: 'Engineering, Business, Midterms & Classes',
    description: 'Course planning, professor recommendations, MySJSU add codes, waitlist strategies, major prerequisites, and study groups.',
    icon: '📚',
    bannerGradient: 'from-[#004280] via-[#0055a2] to-[#e5a823]',
    memberCount: 29800,
    activeNow: 940,
    rules: [
      'Follow the Spartan Honor Code. No academic dishonesty.',
      'Be constructive when discussing professors.',
      'Share syllabus and study guides freely.'
    ]
  },
  {
    id: 'sjsu_housing_food',
    slug: 'sjsu_housing_food',
    name: 's/SJSU_Housing_Food',
    tagline: 'CV2, Joe West, DC Dining & Downtown Boba',
    description: 'Campus housing life, dorm room tips, Dining Commons (DC) menus, Village Market, 7th street food trucks, and downtown San Jose eats.',
    icon: '🧋',
    bannerGradient: 'from-[#0055a2] via-[#3b82f6] to-[#e5a823]',
    memberCount: 22400,
    activeNow: 750,
    rules: [
      'Respect roommate privacy.',
      'Honest reviews of campus food only.',
      'No unauthorized subletting ads.'
    ]
  },
  {
    id: 'sjsu_career_tech',
    slug: 'sjsu_career_tech',
    name: 's/SJSU_Career_Tech',
    tagline: 'Silicon Valley Internships & Tech Fairs',
    description: 'Leveraging SJSU\'s prime Silicon Valley location. Resume reviews, Apple, Google, Adobe, Cisco, NVIDIA internships, and engineering career fairs.',
    icon: '💼',
    bannerGradient: 'from-[#003b73] via-[#0055a2] to-[#0ea5e9]',
    memberCount: 25600,
    activeNow: 890,
    rules: [
      'Keep referral requests professional.',
      'Share interview preparation advice.',
      'Celebrate when a fellow Spartan gets an offer!'
    ]
  },
  {
    id: 'sjsu_memes',
    slug: 'sjsu_memes',
    name: 's/SJSU_Memes',
    tagline: 'Commuter Life, MLK Silence & Campus Humor',
    description: 'Relatable SJSU humor: 4th floor MLK silence, parking garage hunger games at 9:50 AM, VTA light rail delays, and squirrels of Washington Square.',
    icon: '🐿️',
    bannerGradient: 'from-[#e5a823] via-[#f59e0b] to-[#0055a2]',
    memberCount: 31200,
    activeNow: 1420,
    rules: [
      'High-effort Spartan memes only.',
      'Be funny, not mean-spirited.'
    ]
  }
];

export const INITIAL_POSTS: Post[] = [
  {
    id: 'post-1',
    phalanxId: 'sjsu_campus',
    phalanxName: 's/SJSU_Campus',
    author: {
      username: 'skye',
      avatar: 'S',
      rank: 'Senior Spartan • Dean\'s List',
      flair: 'Campus Ambassador'
    },
    title: 'CRITICAL SJSU POLL: Which floor in Dr. Martin Luther King Jr. Library is the ultimate study sanctuary?',
    content: 'Fellow Spartans! Midterm season is here and the search for the supreme study desk is fierce. Which floor gives you peak focus without distractions?',
    type: 'poll',
    poll: {
      id: 'poll-1',
      question: 'Select the best study floor at MLK Library:',
      options: [
        { id: 'opt-1', text: '3rd Floor: Casual quiet with cozy collaborative booths', votes: 540 },
        { id: 'opt-2', text: '5th Floor: Window desks overlooking 4th & San Fernando', votes: 1210 },
        { id: 'opt-3', text: '7th Floor: Absolute pin-drop silence (no whispering)', votes: 980 },
        { id: 'opt-4', text: '8th Floor: Panoramic rooftop skyline views of San Jose', votes: 1430 }
      ],
      totalVotes: 4160,
      expiresAt: 'In 3 days',
      isClosed: false
    },
    upvotes: 2140,
    downvotes: 24,
    userVote: 1,
    commentCount: 3,
    createdAt: '2 hours ago',
    pinned: true,
    tags: ['MLK Library', 'Study Spots', 'SJSU Poll'],
    awards: {
      shield: 18,
      laurel: 12,
      spear: 29
    },
    comments: [
      {
        id: 'c-1',
        postId: 'post-1',
        author: {
          username: 'hoang',
          avatar: 'H',
          rank: 'Junior Spartan',
        },
        content: '8th floor is unmatched! Looking out over the Santa Cruz mountains at golden hour while grinding LeetCode or writing an essay cures all midterms fatigue.',
        createdAt: '1 hour ago',
        upvotes: 480,
        downvotes: 4,
        userVote: 0,
        replies: [
          {
            id: 'c-1-1',
            postId: 'post-1',
            parentId: 'c-1',
            author: {
              username: 'jingfu',
              avatar: 'J',
              rank: 'Graduate Spartan'
            },
            content: 'Just watch out for the elevators during peak class transitions at 1:15 PM! Taking the stairs down from floor 8 is a real workout.',
            createdAt: '40 mins ago',
            upvotes: 215,
            downvotes: 2,
            userVote: 1,
          }
        ]
      },
      {
        id: 'c-2',
        postId: 'post-1',
        author: {
          username: 'meron',
          avatar: 'M',
          rank: 'Sophomore Spartan'
        },
        content: '7th floor strictly if you actually need to finish a 15-page research paper. People respect the silence there like it\'s sacred.',
        createdAt: '30 mins ago',
        upvotes: 182,
        downvotes: 5,
        userVote: 0
      }
    ]
  },
  {
    id: 'post-6',
    phalanxId: 'sjsu_parking',
    phalanxName: 's/SJSU_Parking',
    author: {
      username: 'hoang',
      avatar: 'H',
      rank: 'Junior Spartan',
      flair: 'Daily Commuter'
    },
    title: 'SJSU Parking Survival Guide: South Garage vs North Garage at 9:30 AM 🚗',
    content: 'PSA for everyone commuting to campus this semester: South Garage (7th & San Salvador) was completely filled by 9:20 AM this morning.\n\nHere are the 3 Golden Rules to never be late to class:\n1. If arriving between 9:00 AM - 11:30 AM, skip South Garage entirely. Head straight to North Garage (10th St) rooftop.\n2. Park at the South Campus Park & Ride lot on 7th St across from CEFCU stadium — it always has 400+ open spots and the free shuttle runs every 10 minutes directly to Duncan Hall.\n3. ParkMobile single-day permits are valid across all SJSU general parking spots.',
    type: 'poll',
    poll: {
      id: 'poll-parking-1',
      question: 'Which SJSU garage do you find easiest to park in before 10 AM?',
      options: [
        { id: 'opt-p-1', text: 'South Garage (7th St) — if you arrive before 8:30 AM', votes: 1250 },
        { id: 'opt-p-2', text: 'North Garage (10th & San Fernando) — rooftop spots', votes: 1680 },
        { id: 'opt-p-3', text: 'West Garage (4th & San Salvador)', votes: 740 },
        { id: 'opt-p-4', text: 'South Campus Park & Ride with free shuttle', votes: 990 }
      ],
      totalVotes: 4660,
      expiresAt: 'In 2 days',
      isClosed: false
    },
    upvotes: 3410,
    downvotes: 15,
    userVote: 1,
    commentCount: 2,
    createdAt: '3 hours ago',
    pinned: true,
    tags: ['Parking', 'South Garage', 'Commuter Tips', 'SJSU Advice'],
    awards: {
      shield: 35,
      laurel: 24,
      spear: 42
    },
    comments: [
      {
        id: 'c-6-1',
        postId: 'post-6',
        author: {
          username: 'skye',
          avatar: 'S',
          rank: 'Senior Spartan • Dean\'s List'
        },
        content: 'Park & Ride is the biggest life hack on campus. People spend 45 minutes burning gas in South Garage while I\'m already sitting in class with my iced coffee.',
        createdAt: '2 hours ago',
        upvotes: 380,
        downvotes: 2,
        userVote: 1
      },
      {
        id: 'c-6-2',
        postId: 'post-6',
        author: {
          username: 'jingfu',
          avatar: 'J',
          rank: 'Graduate Spartan'
        },
        content: 'West Garage is also surprisingly quiet after 1:30 PM if you have afternoon lab sections in Science or Duncan.',
        createdAt: '1 hour ago',
        upvotes: 140,
        downvotes: 1,
        userVote: 0
      }
    ]
  },
  {
    id: 'post-2',
    phalanxId: 'sjsu_housing_food',
    phalanxName: 's/SJSU_Housing_Food',
    author: {
      username: 'meron',
      avatar: 'M',
      rank: 'Sophomore Spartan',
      flair: 'Boba Connoisseur'
    },
    title: 'POLL: Best spot for quick caffeine & boba fuel between back-to-back lectures?',
    content: 'When you have 15 minutes between your lecture in Duncan Hall and your seminar in Sweeney, where is your go-to beverage stop?',
    type: 'poll',
    poll: {
      id: 'poll-2',
      question: 'Where do you grab your campus pick-me-up?',
      options: [
        { id: 'opt-2-1', text: 'Tea Lyfe on 7th Street (Brown sugar milk tea)', votes: 940 },
        { id: 'opt-2-2', text: 'Student Union Starbucks (Mobile order pickup)', votes: 1120 },
        { id: 'opt-2-3', text: 'Philz Coffee on Paseo de San Antonio (Mint Mojito)', votes: 830 },
        { id: 'opt-2-4', text: '7 Leaves Cafe on 4th & San Fernando', votes: 610 }
      ],
      totalVotes: 3500,
      expiresAt: 'In 4 days',
      isClosed: false
    },
    upvotes: 1580,
    downvotes: 12,
    userVote: 0,
    commentCount: 2,
    createdAt: '5 hours ago',
    tags: ['Boba', 'Campus Food', 'Student Union'],
    awards: {
      shield: 11,
      laurel: 16,
      spear: 8
    },
    comments: [
      {
        id: 'c-3',
        postId: 'post-2',
        author: {
          username: 'skye',
          avatar: 'S',
          rank: 'Senior Spartan • Dean\'s List'
        },
        content: 'Philz Mint Mojito iced has carried me through 3 years of computer architecture midterms. Pro tip: mobile order 20 mins before your lecture finishes!',
        createdAt: '3 hours ago',
        upvotes: 112,
        downvotes: 1,
        userVote: 1
      }
    ]
  },
  {
    id: 'post-3',
    phalanxId: 'sjsu_memes',
    phalanxName: 's/SJSU_Memes',
    author: {
      username: 'hoang',
      avatar: 'H',
      rank: 'Junior Spartan'
    },
    title: 'POLL: What is the most universally shared traumatic SJSU experience?',
    content: 'Every Spartan has lived through at least one of these character-building rites of passage. Which one took years off your life?',
    type: 'poll',
    poll: {
      id: 'poll-3',
      question: 'Which SJSU struggle hurts the most?',
      options: [
        { id: 'opt-3-1', text: 'Circling South Garage 40 minutes at 9:45 AM', votes: 2340 },
        { id: 'opt-3-2', text: 'Stuck on MySJSU class waitlist at position #1 all week', votes: 1420 },
        { id: 'opt-3-3', text: '2:30 AM Joe West dorm fire alarm drill in pajamas', votes: 890 },
        { id: 'opt-3-4', text: 'Running through pouring rain from North Garage to Sweeney Hall', votes: 650 }
      ],
      totalVotes: 5300,
      expiresAt: 'In 2 days',
      isClosed: false
    },
    upvotes: 3120,
    downvotes: 16,
    userVote: 1,
    commentCount: 2,
    createdAt: '7 hours ago',
    tags: ['Parking', 'Commuter', 'Relatable', 'Humor'],
    awards: {
      shield: 42,
      laurel: 38,
      spear: 55
    },
    comments: [
      {
        id: 'c-4',
        postId: 'post-3',
        author: {
          username: 'meron',
          avatar: 'M',
          rank: 'Sophomore Spartan'
        },
        content: 'Circling South Garage at 9:45 AM is literally real-life Hunger Games. You make eye contact with someone walking toward a car and pray they\'re leaving.',
        createdAt: '5 hours ago',
        upvotes: 420,
        downvotes: 3,
        userVote: 0
      }
    ]
  },
  {
    id: 'post-4',
    phalanxId: 'sjsu_campus',
    phalanxName: 's/SJSU_Campus',
    author: {
      username: 'meron',
      avatar: 'M',
      rank: 'Sophomore Spartan',
      flair: 'Campus Photographer'
    },
    title: 'Tower Hall bathed in sunset light this evening! SJSU campus looking stunning in Blue & Gold 💙💛',
    content: 'Took this right outside Morris Dailey Auditorium after my evening seminar. San Jose golden hour hits different on Tower Lawn with the palm trees and historic brickwork.',
    type: 'image',
    mediaUrl: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=900&auto=format&fit=crop&q=80',
    upvotes: 2480,
    downvotes: 8,
    userVote: 0,
    commentCount: 1,
    createdAt: '9 hours ago',
    tags: ['Tower Hall', 'Campus Aesthetic', 'Sunset', 'SJSU Vibe'],
    awards: {
      shield: 28,
      laurel: 35,
      spear: 22
    },
    comments: [
      {
        id: 'c-5',
        postId: 'post-4',
        author: {
          username: 'jingfu',
          avatar: 'J',
          rank: 'Graduate Spartan'
        },
        content: 'Sitting on Tower Lawn between classes is legitimately the best part of being an SJSU student. So peaceful.',
        createdAt: '7 hours ago',
        upvotes: 88,
        downvotes: 0,
        userVote: 0
      }
    ]
  },
  {
    id: 'post-5',
    phalanxId: 'sjsu_career_tech',
    phalanxName: 's/SJSU_Career_Tech',
    author: {
      username: 'jingfu',
      avatar: 'J',
      rank: 'Graduate Spartan • Apple Intern'
    },
    title: 'How I landed an Apple software engineering internship from SJSU: Key takeaways for fellow students',
    content: 'A lot of folks underestimate California State Universities, but Silicon Valley companies LOVE SJSU grads because we are practical, collaborative, and hardworking. Here are 3 tips:\n\n1. Attend the SJSU STEM Career Fair in the Student Union Ballroom — recruiters take paper resumes seriously.\n2. Get involved with campus clubs like SJSU ACM, IEEE, or Women in CS.\n3. Build 2 solid full-stack or systems projects that you can talk passionately about for 20 minutes.',
    type: 'text',
    upvotes: 3890,
    downvotes: 18,
    userVote: 1,
    commentCount: 1,
    createdAt: '14 hours ago',
    tags: ['Career', 'Internship', 'Apple', 'Software Engineering'],
    awards: {
      shield: 50,
      laurel: 65,
      spear: 42
    },
    comments: [
      {
        id: 'c-5-1',
        postId: 'post-5',
        author: {
          username: 'skye',
          avatar: 'S',
          rank: 'Senior Spartan • Dean\'s List'
        },
        content: 'Spartans in Silicon Valley represent! SJSU supplies more engineers to tech giants than almost any school in NorCal. Proud of you!',
        createdAt: '12 hours ago',
        upvotes: 340,
        downvotes: 1,
        userVote: 1
      }
    ]
  }
];

export const SPARTAN_AWARDS_CATALOG = [
  {
    id: 'shield' as const,
    name: 'Spartan Blue Hoplon',
    icon: '🛡️',
    description: 'Awarded for holding down the study line, great advice, or campus kindness.',
    cost: 50,
  },
  {
    id: 'laurel' as const,
    name: 'Golden Tower Award',
    icon: '🏛️',
    description: 'Celebrates iconic SJSU contributions, academic excellence, or school pride.',
    cost: 100,
  },
  {
    id: 'spear' as const,
    name: 'Sammy\'s Gold Spear',
    icon: '⚔️',
    description: 'The highest Spartan honor. Bestowed upon posts of unmatched wit and blue & gold spirit.',
    cost: 250,
  }
];

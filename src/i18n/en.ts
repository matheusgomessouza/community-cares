export const en = {
  "common.appName": "Community Cares",
  "common.back": "Back",
  "common.close": "Close",

  "signIn.headline": "Food near you, free of charge.",
  "signIn.body":
    "See on the map the kitchens, shelters and hospitals that serve food in Blumenau.",
  "signIn.title": "Sign in",
  "signIn.github": "Continue with GitHub",
  "signIn.githubLoading": "Signing in with GitHub…",
  "signIn.errorTitle": "Could not sign in",
  "signIn.errorBody": "Check your connection and try again.",
  "signIn.retry": "Try again",

  "map.openProfile": "Open profile",
  "map.openFilter": "Filter locations",
  "map.locate": "Center on my location",
  "map.filterTitle": "Filter by",
  "map.clear": "Clear",
  "map.showOnMap": "Show on map",
  "map.noLocationTitle": "No access to your location",
  "map.noLocationBody": "Allow location access to see the places near you.",
  "map.allowLocation": "Allow location",
  "map.unsupported": "The map is available on Android and iOS only.",
  "map.address": "Address",
  "map.contact": "Contact",

  "locationType.community-kitchen": "Community kitchen",
  "locationType.solidarity-kitchen": "Solidarity kitchen",
  "locationType.shelter": "Shelter",
  "locationType.hospital": "Hospital",

  "profile.title": "Profile",
  "profile.help": "Questions and answers",
  "profile.achievements": "Achievements",
  "profile.achievementsCount": "{done} of {total}",
  "profile.recentActivity": "Recent activity",
  "profile.myImpact": "My impact",
  "profile.peopleHelped": "People helped",
  "profile.hoursVolunteered": "Hours volunteered",
  "profile.projectsSupported": "Projects supported",
  "profile.signOut": "Sign out",
  "profile.signOutFailedTitle": "Could not sign out",
  "profile.signOutFailedBody": "Your session is still active. Try again.",
  "profile.photoPlaceholder": "No photo",

  "achievement.streetAngel": "Street angel",
  "achievement.guide": "Guide",
  "achievement.firstAid": "First aid",
  "achievement.shelterBuilder": "Shelter builder",
  "achievement.mealDonor": "Meal donor",

  "activity.clothes.title": "Donated clothes downtown",
  "activity.clothes.description":
    "Delivered winter clothes at the collection point.",
  "activity.meals.title": "Served meals at the shelter",
  "activity.meals.description": "Helped with the Saturday lunch.",

  "assistant.title": "Questions and answers",
  "assistant.greeting":
    "Hi! I answer questions about Community Cares and the approved places on the map.",
  "assistant.commonQuestions": "Common questions",
  "assistant.inputLabel": "Your question",
  "assistant.placeholder": "Type your question",
  "assistant.send": "Send",
  "assistant.counter": "{count} of {max} characters",
  "assistant.comingSoon":
    "The AI assistant is coming soon. For now, tap a common question.",
  "assistant.noticeTitle": "Do not send personal data",
  "assistant.noticeBody":
    "Your questions go to a free AI model that can keep the text.",
  "assistant.pending": "Finding the answer…",
  "assistant.youSaid": "You said",
  "assistant.botSaid": "Community Cares answered",
  "assistant.errorTitle": "Could not answer right now",
  "assistant.errorBody": "Try again in a few minutes.",
  "assistant.limitTitle": "You reached today's limit",
  "assistant.limitBody": "You can ask new questions tomorrow.",
  "assistant.retry": "Try again",
  "faq.find.question": "How do I find a place?",
  "faq.find.answer":
    "Open the map. The pins show the kitchens, shelters and hospitals that serve food near you.",
  "faq.suggest.question": "Can I suggest a place?",
  "faq.suggest.answer":
    "Yes. Send the place through the Community Cares website. An administrator checks it before it shows on the map.",
  "faq.free.question": "Is the app free?",
  "faq.free.answer": "Yes. Community Cares is free for everyone.",
  "faq.global.question": "What is the global figure?",
  "faq.global.answer":
    "According to the UN, about 150 million people live without a home worldwide.",
  "faq.why.question": "Why does it matter?",
  "faq.why.answer": "Helping these people secures basic needs and dignity.",
} as const;

export type MessageKey = keyof typeof en;

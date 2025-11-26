# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).


## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
# ParkingLotApp_with_detector


Version 4 Release Notes:

This release introduces a major improvement in cross-platform reliability and user experience:

Resolved the iOS compatibility issue that previously prevented the application from being executed on Apple devices. The parking-lot system is now fully operational across iOS, Android, and Web without triggering runtime errors.

Redesigned the user interface for optimal clarity and performance — the app now displays one parking zone at a time, reducing information overload and enhancing usability, especially on mobile devices.

Added a fully automated parking session history + billing system. Every parking event (vehicle entry and exit) is now logged with:

  -Timestamp of entry and departure
  -Total parking duration
  -Calculated parking fee based on configured billing rules
Billing calculations are executed entirely on the backend to ensure data integrity and prevent tampering on the client side.

System startup

Start the backend server:

node server.js


Launch the frontend UI:

npx expo start
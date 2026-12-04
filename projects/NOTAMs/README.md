# Smart NOTAM Prioritization System

**University of Oklahoma capstone · Group E · Fall 2025**

A collaborative aviation software project designed to reduce information overload by retrieving and prioritizing Notices to Air Missions.

## Technical scope

- Java 21 and Gradle build tooling
- FAA API wrapper, fetching and parsing components
- NOTAM deduplication, scoring and prioritization
- Plain and colored command-line output
- JUnit 5 and Mockito tests, mock API data and optional live integration tests

The archived README documents a main CLI that parses departure and destination airport arguments but does not yet fetch NOTAMs through that entry point. Separate API and mock-data entry points are documented.

## Development commands

The original project documents `./gradlew runWithMockData`, `./gradlew test` and `./gradlew build`. Live integration requires FAA credentials.

This portfolio summary is based on the supplied source archive. Tests have not been rerun; team source is not redistributed here.

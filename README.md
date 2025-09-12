# Fitness Recommender App

A simple web application that provides fitness exercise recommendations based on natural language queries, using Google Cloud's Vertex AI for semantic search and text-to-speech capabilities.

## Features

-   **Semantic Search**: Find exercises using natural language (e.g., "what are some good exercises for my lower back?").
-   **Vector Search**: Utilizes Vertex AI embeddings and Firestore vector search to find the most relevant exercises.
-   **Text-to-Speech**: Generates audio descriptions for exercises on demand.

## Tech Stack

-   **Backend**: Node.js, Express.js
-   **AI/ML**:
    -   Google Cloud Vertex AI (for text embeddings)
    -   Google Cloud Text-to-Speech
    -   LangChain.js
-   **Database**: Google Cloud Firestore (for storing exercise data and vector embeddings)

## Setup

### Prerequisites

-   Node.js 
-   A Google Cloud Platform project with:
    -   Vertex AI API enabled.
    -   Firestore in Datastore mode enabled.
    



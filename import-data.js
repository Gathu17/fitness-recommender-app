import { Firestore,
         FieldValue,
} from '@google-cloud/firestore';
import { VertexAIEmbeddings } from "@langchain/google-vertexai";
import * as dotenv from 'dotenv';
import fs from 'fs/promises';
import { json } from 'stream/consumers';

// Load environment variables
dotenv.config();

// Configure logging
const logger = {
  info: (message) => console.log(`INFO - ${new Date().toISOString()} - ${message}`),
  error: (message) => console.error(`ERROR - ${new Date().toISOString()} - ${message}`),
};

async function loadFitnessDataFromURL() {
  try {
    const response = await fetch("https://huggingface.co/datasets/HazSylvia/Fitness_dataset/resolve/main/FITNESS_DATASET.csv");
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const csvData = await response.text();
      // Assuming the CSV has headers and is comma-separated
      const lines = csvData.split('\n');
      const headers = lines[0].split(',');
      const jsonData = lines.slice(1).map(line => {
        const values = line.split(',');
        return headers.reduce((obj, header, index) => {
          obj[header.trim()] = values[index].trim();
          return obj;
        }, {});
      });
      logger.info(`Loaded ${jsonData.length} poses.`);
      return jsonData;
    } catch (error) {
      logger.error(`Error loading data from URL: ${error}`);
      return null;
    
    
    }
}

function createFirestoreDocuments(poses) {
  const documents = [];
  for (const pose of poses) {
    // Convert the pose to a string representation for pageContent
    const pageContent = `
name: ${pose.name || ''}
description: ${pose.description || ''}
sanskrit_name: ${pose.sanskrit_name || ''}
expertise_level: ${pose.expertise_level || 'N/A'}
pose_type: ${pose.pose_type || 'N/A'}
    `.trim();

    // The metadata will be the whole pose
    const metadata = pose;
    documents.push({ pageContent, metadata });
  }
  logger.info(`Created ${documents.length} Langchain documents.`);
  return documents;
}

async function main() {
  const allPoses = await loadFitnessDataFromURL();
  const documents = createFirestoreDocuments(allPoses);
  logger.info(`Successfully created Firestore documents. Total documents: ${documents.length}`);

  const embeddings = new VertexAIEmbeddings({
    model: process.env.EMBEDDING_MODEL_NAME,
  });
  
  // Initialize Firestore
  const firestore = new Firestore({
    projectId: process.env.PROJECT_ID,
    databaseId: process.env.DATABASE,
  });

  const collectionName = process.env.TEST_COLLECTION;

  for (const doc of documents) {
    try {
      // 1. Generate Embeddings
      const singleVector = await embeddings.embedQuery(doc.pageContent);

      // 2. Store in Firestore with Embeddings
      const firestoreDoc = {
        content: doc.pageContent,
        metadata: doc.metadata, // Store the original data as metadata
        embedding: FieldValue.vector(singleVector), // Add the embedding vector
      };

      const docRef = firestore.collection('yoga_poses').doc();
      await docRef.set(firestoreDoc);
      logger.info(`Document ${docRef.id} added to Firestore with embedding.`);
    } catch (error) {
      logger.error(`Error processing document: ${error}`);
    }
  }

  logger.info('Finished adding documents to Firestore.');
}

main();

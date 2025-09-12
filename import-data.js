import { Firestore,
         FieldValue,
} from '@google-cloud/firestore';
import { VertexAIEmbeddings } from "@langchain/google-vertexai";
import * as dotenv from 'dotenv';
import fs from 'fs/promises';

// Load environment variables
dotenv.config();

// Configure logging
const logger = {
  info: (message) => console.log(`INFO - ${new Date().toISOString()} - ${message}`),
  error: (message) => console.error(`ERROR - ${new Date().toISOString()} - ${message}`),
};

async function loadFitnessDataFromCSV(filePath) {
  try {
      const csvData = await fs.readFile(filePath, 'utf-8');
      
      const lines = csvData.split('\n');

      const headers = lines[0].split(',');

      const jsonData = lines.slice(1).map(line => {
        const values = line.split(',');
      
        return headers.reduce((obj, header, index) => {
          const value = values[index] ? values[index].trim() : '';
          obj[header.trim().toLowerCase()] = value;
          return obj;
        }, {});
      }).filter(pose => pose.title); // Filter out empty lines
      logger.info(`Loaded ${jsonData.length} poses.`);
      return jsonData.slice(0, 100);
    } catch (error) {
      logger.error(`Error loading data from CSV file: ${error}`);
      return null;
    }
}

async function loadYogaPosesDataFromJSON(filepath) {
  try {
    const data = await fs.readFile(filepath, 'utf-8');
    const poses = JSON.parse(data);
    logger.info(`Loaded ${poses.length} poses.`);
    return poses;
  } catch (error) {
    logger.error(`Error loading dataset: ${error}`);
    return null;
  }
}

function createFirestoreDocuments(poses) {
  const documents = [];
  
  for (const pose of poses) {
    const pageContent = `
name: ${pose.title || ''}
description: ${pose.desc || ''}
type: ${pose.type || ''}
body_part: ${pose.bodypart || ''}
equipment: ${pose.equipment || 'N/A'}
difficulty: ${pose.level || 'N/A'}
    `.trim();

    const cleaned = {};
    for (const [key, value] of Object.entries(pose)) {
      if (key && key.trim() !== "") {
        cleaned[key] = value;
      } else {
        cleaned["id"] = value;
      }
    }
    const metadata = cleaned;
    documents.push({ pageContent, metadata });
  }
  logger.info(`Created ${documents.length} Langchain documents.`);
  return documents;
}

async function main() {
  const allPoses = await loadFitnessDataFromCSV('./data/megaGymDataset.csv');
  if (!allPoses) {
    logger.error("Could not load fitness data. Exiting.");
    return;
  }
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
  logger.info(`documents: ${documents.length}`)
  for (const doc of documents) {
    try {
      if (!doc.pageContent || !doc.pageContent.trim()) {
      logger.warn(`Skipping empty document: ${JSON.stringify(doc.metadata)}`);
      continue;
    }
      // 1. Generate Embeddings
      const singleVector = await embeddings.embedQuery(doc.pageContent);

     
      const firestoreDoc = {
        content: doc.pageContent,
        metadata: doc.metadata, 
        embedding: FieldValue.vector(singleVector),
      };

      const docRef = firestore.collection('fitness_exercises').doc();
      await docRef.set(firestoreDoc);
      logger.info(`Document ${docRef.id} added to Firestore with embedding.`);
    } catch (error) {
      logger.error(`Error processing document: ${error}`);
    }
  }

  logger.info('Finished adding documents to Firestore.');
}

main();

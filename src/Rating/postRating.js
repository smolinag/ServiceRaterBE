const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, PutCommand } = require("@aws-sdk/lib-dynamodb");

const postRating = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let newRating = {};
  let data = JSON.parse(event.body);
  console.log("Received data:", data);

  if (data && data.id && data.rating && data.deviceId && data.date && data.employeeName) {
    const dateStr = data.date.split("-");
    const year = dateStr[0];
    const month = dateStr[1];
    const day = dateStr[2];
    newRating = {
      id: data.id,
      rangeId: year + "-" + month + "-" + day + "-" + data.deviceId + "-" + new Date().toLocaleString(),
      rating: data.rating,
      comment: data.comment,
      employeeName: data.employeeName,
      deviceId: data.deviceId,
      createdAt: data.date,
      raterName: data.raterName,
      ratingTimeMs: data.ratingTimeMs,
      product: data.product
    };
    const params = {
      TableName: process.env.RATING_TABLE,
      Item: newRating,
    };
    try {
      await dynamoDB.send(new PutCommand(params));
      statusCode = 201;
    } catch (error) {
      console.error("Error saving rating:", error);
      statusCode = 500;
      newRating = { error: "Could not save rating" };
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(newRating),
  };
};

module.exports = {
  handler: postRating,
};

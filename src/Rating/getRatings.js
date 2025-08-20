const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, QueryCommand } = require("@aws-sdk/lib-dynamodb");

const getRatings = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let ratings = [];

  console.log(event);

  if (event["queryStringParameters"]) {
    const id = event["queryStringParameters"]["userId"];
    const year = event["queryStringParameters"]["year"];
    const month = event["queryStringParameters"]["month"];
    const day = event["queryStringParameters"]["day"];
    if (id) {
      let rangeId;
      if (year) {
        rangeId = year;
        if (month) {
          rangeId += "-" + month;
          if (day) {
            rangeId += "-" + day;
          }
        }
      }
      let params = {
        TableName: process.env.RATING_TABLE,
        ExpressionAttributeValues: rangeId
          ? {
              ":id": id,
              ":rangeId": rangeId,
            }
          : {
              ":id": id,
            },
        KeyConditionExpression: rangeId ? "id = :id and begins_with(rangeId, :rangeId)" : "id = :id",
      };
      console.log(params);
      try {
        const data = await dynamoDB.send(QueryCommand(params)).promise();
        ratings = data.Items;
        console.log(ratings);
        statusCode = 200;
      } catch (err) {
        console.error("Error getting ratings for id: " + id + ", rangeId: " + rangeId, err);
        statusCode = 500;
      }
    }
  }
  return {
    statusCode,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": true,
    },
    body: JSON.stringify(ratings),
  };
};

module.exports = {
  handler: getRatings,
};

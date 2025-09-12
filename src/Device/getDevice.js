const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, GetCommand } = require("@aws-sdk/lib-dynamodb");

const getDevice = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let device = null;

  console.log(event);

  if (event["queryStringParameters"]) {
    const id = event["queryStringParameters"]["id"];
    if (id) {
      let params = {
        TableName: process.env.DEVICE_TABLE,
        Key: { id: id },
      };
      console.log(params);
      try {
        const data = await dynamoDB.send(new GetCommand(params));
        device = data.Item;
        console.log(device);
        statusCode = 200;
      } catch (err) {
        console.error("Error getting Device for id: " + id, err);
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
    body: JSON.stringify(device),
  };
};

module.exports = {
  handler: getDevice,
};

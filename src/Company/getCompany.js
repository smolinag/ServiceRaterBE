const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient, GetCommand } = require("@aws-sdk/lib-dynamodb");

const getCompany = async (event) => {
  const client = new DynamoDBClient({});
  const dynamoDB = DynamoDBDocumentClient.from(client);

  let statusCode = 400;
  let company = null;

  console.log(event);

  if (event["queryStringParameters"]) {
    const id = event["queryStringParameters"]["id"];
    if (id) {
      let params = {
        TableName: process.env.COMPANY_TABLE,
        Key: { id: id },
      };
      console.log(params);
      try {
        const data = await dynamoDB.send(new GetCommand(params));
        company = data.Item;
        console.log(company);
        statusCode = 200;
      } catch (err) {
        console.error("Error getting Company for id: " + id, err);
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
    body: JSON.stringify(company),
  };
};

module.exports = {
  handler: getCompany,
};

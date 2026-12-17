import { gql } from "@apollo/client/core";

export const UpdateUserSubscription = gql`
  subscription OnUpdateUser {
    onUpdateUser {
      username
      id
      createdAt
      administrator
      moderator
      avatar
      blocked
      status
      nameColor
      bot
      nickname {
        nickname
      }
    }
  }
`;

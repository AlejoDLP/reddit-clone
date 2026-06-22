import { useEffect, useRef } from 'react'
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query'
import { useVirtualizer } from '@tanstack/react-virtual'
import api from '../api'
import PostItem from './PostItem'
import CreatePost from './CreatePost'
import { socket } from '../socket'
import type { Post } from '../types'
import Skeleton from './Skeleton'

interface Props {
    subreddit?: string
    sort: string
    searchTerm?: string
    flair?: string
    username?: string
    dateFrom?: string
    dateTo?: string
    isSubredditCreator?: boolean
    isModerator?: boolean
}

interface FetchPostsParams {
    pageParam: number
    sort: string
    subreddit?: string
    search?: string
    flair?: string
    username?: string
    dateFrom?: string
    dateTo?: string
}

const PAGE_SIZE = 10

const fetchPosts = async ({
    pageParam = 1,
    sort,
    subreddit,
    search,
    flair,
    username,
    dateFrom,
    dateTo
}: FetchPostsParams) => {
    const params: Record<string, string | number | undefined> = {
        page: pageParam,
        limit: PAGE_SIZE,
        sort
    }
    if (subreddit) params.subreddit = subreddit
    if (search) params.search = search
    if (flair) params.flair = flair
    if (username) params.username = username
    if (dateFrom) params.dateFrom = dateFrom
    if (dateTo) params.dateTo = dateTo
    const { data } = await api.get('/posts', { params })
    return data as Post[]
}

const PostList = ({
    subreddit,
    sort,
    searchTerm = '',
    flair,
    username,
    dateFrom,
    dateTo,
    isSubredditCreator,
    isModerator
}: Props) => {
    const queryClient = useQueryClient()
    const parentRef = useRef<HTMLDivElement>(null)

    const { data, fetchNextPage, hasNextPage, isFetchingNextPage } =
        useInfiniteQuery<Post[]>({
            queryKey: [
                'posts',
                sort,
                subreddit,
                searchTerm,
                flair,
                username,
                dateFrom,
                dateTo
            ],
            queryFn: ({ pageParam }) =>
                fetchPosts({
                    pageParam: pageParam as number,
                    sort,
                    subreddit,
                    search: searchTerm,
                    flair,
                    username,
                    dateFrom,
                    dateTo
                }),
            getNextPageParam: (lastPage, pages) => {
                if (lastPage.length < PAGE_SIZE) return undefined
                return pages.length + 1
            },
            initialPageParam: 1
        })

    const allPosts = data?.pages.flat() || []

    // eslint-disable-next-line react-hooks/incompatible-library
    const virtualizer = useVirtualizer({
        count: hasNextPage ? allPosts.length + 1 : allPosts.length,
        getScrollElement: () => parentRef.current,
        estimateSize: () => 200,
        measureElement: (el: Element) => {
            return el.getBoundingClientRect().height
        },
        overscan: 5
    })

    const virtualItems = virtualizer.getVirtualItems()

    // Socket listeners
    useEffect(() => {
        const handlePostEvent = () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] })
        }
        socket.on('post:created', handlePostEvent)
        socket.on('post:deleted', handlePostEvent)
        socket.on('post:updated', handlePostEvent)
        return () => {
            socket.off('post:created', handlePostEvent)
            socket.off('post:deleted', handlePostEvent)
            socket.off('post:updated', handlePostEvent)
        }
    }, [queryClient])

    // Load more when scrolling near the bottom
    useEffect(() => {
        const lastIndex = virtualItems.length - 1
        if (
            lastIndex >= 0 &&
            virtualItems[lastIndex].index >= allPosts.length - 1 &&
            hasNextPage &&
            !isFetchingNextPage
        ) {
            fetchNextPage()
        }
    }, [
        virtualItems,
        hasNextPage,
        isFetchingNextPage,
        fetchNextPage,
        allPosts.length
    ])

    if (data === undefined) {
        return (
            <div>
                {!subreddit && <CreatePost />}
                <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                        <Skeleton key={i} className="h-24 rounded-xl" />
                    ))}
                </div>
            </div>
        )
    }

    return (
        <div>
            {!subreddit && <CreatePost />}
            <div
                ref={parentRef}
                className="h-[calc(100vh-120px)] overflow-auto"
            >
                <div
                    style={{
                        height: `${virtualizer.getTotalSize()}px`,
                        width: '100%',
                        position: 'relative'
                    }}
                >
                    {virtualItems.map((virtualItem) => {
                        const isLoader = virtualItem.index > allPosts.length - 1
                        const post = allPosts[virtualItem.index]

                        return (
                            <div
                                key={virtualItem.key}
                                ref={virtualizer.measureElement}
                                data-index={virtualItem.index}
                                style={{
                                    position: 'absolute',
                                    top: 0,
                                    left: 0,
                                    width: '100%',
                                    transform: `translateY(${virtualItem.start}px)`
                                }}
                            >
                                {isLoader ? (
                                    hasNextPage ? (
                                        <Skeleton className="h-24 rounded-xl m-2" />
                                    ) : null
                                ) : (
                                    <PostItem
                                        post={post}
                                        onVote={() => {}}
                                        isSubredditCreator={isSubredditCreator}
                                        isModerator={isModerator}
                                    />
                                )}
                            </div>
                        )
                    })}
                </div>
            </div>
        </div>
    )
}

export default PostList
